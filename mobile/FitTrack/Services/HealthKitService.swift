import Foundation
import HealthKit
import Supabase

@MainActor
class HealthKitService: ObservableObject {
    static let shared = HealthKitService()
    
    private let healthStore = HKHealthStore()
    
    @Published var isAuthorized = false
    @Published var isSyncing = false
    @Published var lastSyncDate: Date?
    @Published var error: String?
    
    // Step tracking
    @Published var todaySteps: Int = 0
    @Published var todayDistance: Double = 0 // in km
    @Published var stepsGoal: Int = 10000
    @Published var isLoadingSteps = false
    
    private init() {
        checkAuthorizationStatus()
        loadStepsGoal()
        
        // Fetch steps on init if authorized
        if isAuthorized {
            Task {
                await fetchTodaySteps()
                startObservingSteps()
            }
        }
    }
    
    var isHealthKitAvailable: Bool {
        HKHealthStore.isHealthDataAvailable()
    }
    
    var stepsProgress: Double {
        min(1.0, Double(todaySteps) / Double(stepsGoal))
    }
    
    private func checkAuthorizationStatus() {
        guard isHealthKitAvailable else {
            isAuthorized = false
            return
        }
        
        // Check authorization for both weight and steps
        let weightType = HKQuantityType(.bodyMass)
        let stepType = HKQuantityType(.stepCount)
        
        let weightStatus = healthStore.authorizationStatus(for: weightType)
        let stepStatus = healthStore.authorizationStatus(for: stepType)
        
        // Consider authorized if either is authorized (user might only want one)
        // For steps to work, we need read access which shows as .notDetermined until actually queried
        // So we'll be more lenient here
        isAuthorized = weightStatus == .sharingAuthorized || stepStatus != .notDetermined
    }
    
    /// Call this when view appears to ensure steps are fetched
    func refreshStepsIfAuthorized() async {
        // Always try to fetch steps - HealthKit will return 0 if not authorized
        // This handles the case where authorization was previously granted
        await fetchTodaySteps()
        startObservingSteps()
    }
    
    private func loadStepsGoal() {
        stepsGoal = UserDefaults.standard.integer(forKey: "stepsGoal")
        if stepsGoal == 0 { stepsGoal = 10000 }
    }
    
    func setStepsGoal(_ goal: Int) {
        stepsGoal = goal
        UserDefaults.standard.set(goal, forKey: "stepsGoal")
    }
    
    func requestAuthorization() async {
        guard isHealthKitAvailable else {
            error = "HealthKit is not available on this device"
            return
        }
        
        let typesToRead: Set<HKObjectType> = [
            HKQuantityType(.bodyMass),
            HKQuantityType(.bodyFatPercentage),
            HKQuantityType(.leanBodyMass),
            HKQuantityType(.stepCount),
            HKQuantityType(.distanceWalkingRunning),
        ]
        
        let typesToWrite: Set<HKSampleType> = [
            HKQuantityType(.bodyMass),
        ]
        
        do {
            try await healthStore.requestAuthorization(toShare: typesToWrite, read: typesToRead)
            checkAuthorizationStatus()
            
            // Start observing steps after authorization
            await fetchTodaySteps()
            startObservingSteps()
            
            HapticManager.shared.notification(type: .success)
        } catch {
            self.error = error.localizedDescription
            HapticManager.shared.notification(type: .error)
        }
    }
    
    // MARK: - Step Tracking
    
    func fetchTodaySteps() async {
        isLoadingSteps = true
        
        let calendar = Calendar.current
        let now = Date()
        let startOfDay = calendar.startOfDay(for: now)
        
        // Fetch steps
        if let steps = try? await fetchStepCount(from: startOfDay, to: now) {
            todaySteps = steps
        }
        
        // Fetch distance
        if let distance = try? await fetchDistance(from: startOfDay, to: now) {
            todayDistance = distance
        }
        
        isLoadingSteps = false
    }
    
    private func fetchStepCount(from startDate: Date, to endDate: Date) async throws -> Int {
        let stepType = HKQuantityType(.stepCount)
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        return try await withCheckedThrowingContinuation { continuation in
            let query = HKStatisticsQuery(
                quantityType: stepType,
                quantitySamplePredicate: predicate,
                options: .cumulativeSum
            ) { _, result, error in
                if let error = error {
                    continuation.resume(throwing: error)
                    return
                }
                
                let steps = result?.sumQuantity()?.doubleValue(for: .count()) ?? 0
                continuation.resume(returning: Int(steps))
            }
            
            healthStore.execute(query)
        }
    }
    
    private func fetchDistance(from startDate: Date, to endDate: Date) async throws -> Double {
        let distanceType = HKQuantityType(.distanceWalkingRunning)
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        return try await withCheckedThrowingContinuation { continuation in
            let query = HKStatisticsQuery(
                quantityType: distanceType,
                quantitySamplePredicate: predicate,
                options: .cumulativeSum
            ) { _, result, error in
                if let error = error {
                    continuation.resume(throwing: error)
                    return
                }
                
                let meters = result?.sumQuantity()?.doubleValue(for: .meter()) ?? 0
                let km = meters / 1000.0
                continuation.resume(returning: km)
            }
            
            healthStore.execute(query)
        }
    }
    
    private func startObservingSteps() {
        guard isHealthKitAvailable else { return }
        
        let stepType = HKQuantityType(.stepCount)
        
        let query = HKObserverQuery(sampleType: stepType, predicate: nil) { [weak self] _, _, error in
            if error == nil {
                Task { @MainActor in
                    await self?.fetchTodaySteps()
                }
            }
        }
        
        healthStore.execute(query)
    }
    
    func syncStepsToBackend() async {
        guard isAuthorized else { return }
        guard let session = try? await supabase.auth.session else {
            print("❌ No auth session for step sync")
            return
        }
        
        do {
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            let today = formatter.string(from: Date())
            
            struct StepUpsert: Encodable {
                let user_id: String
                let date: String
                let steps: Int
                let distance_km: Double
                let source: String
            }
            
            // Upsert to daily_steps table (insert or update if exists)
            try await supabase
                .from("daily_steps")
                .upsert(StepUpsert(
                    user_id: session.user.id.uuidString,
                    date: today,
                    steps: todaySteps,
                    distance_km: todayDistance,
                    source: "healthkit"
                ), onConflict: "user_id,date")
                .execute()
            
            print("✅ Steps synced to Supabase: \(todaySteps) steps")
        } catch {
            print("❌ Failed to sync steps: \(error)")
        }
    }
    
    // MARK: - Weight Sync
    
    func syncWeightFromHealthKit() async {
        guard isAuthorized else {
            error = "HealthKit not authorized"
            return
        }
        
        isSyncing = true
        error = nil
        
        do {
            let entries = try await fetchWeightEntries(days: 30)
            
            // Sync to backend
            if !entries.isEmpty {
                try await syncToBackend(entries: entries)
            }
            
            lastSyncDate = Date()
            UserDefaults.standard.set(lastSyncDate, forKey: "healthKitLastSync")
            HapticManager.shared.notification(type: .success)
        } catch {
            self.error = error.localizedDescription
            HapticManager.shared.notification(type: .error)
        }
        
        isSyncing = false
    }
    
    private func fetchWeightEntries(days: Int) async throws -> [WeightEntryCreate] {
        let weightType = HKQuantityType(.bodyMass)
        
        let calendar = Calendar.current
        let endDate = Date()
        guard let startDate = calendar.date(byAdding: .day, value: -days, to: endDate) else {
            throw HealthKitError.invalidDate
        }
        
        let predicate = HKQuery.predicateForSamples(
            withStart: startDate,
            end: endDate,
            options: .strictEndDate
        )
        
        let sortDescriptor = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)
        
        return try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(
                sampleType: weightType,
                predicate: predicate,
                limit: HKObjectQueryNoLimit,
                sortDescriptors: [sortDescriptor]
            ) { _, samples, error in
                if let error = error {
                    continuation.resume(throwing: error)
                    return
                }
                
                guard let quantitySamples = samples as? [HKQuantitySample] else {
                    continuation.resume(returning: [])
                    return
                }
                
                let formatter = DateFormatter()
                formatter.dateFormat = "yyyy-MM-dd"
                
                // Group by date (keep latest per day)
                var entriesByDate: [String: WeightEntryCreate] = [:]
                
                for sample in quantitySamples {
                    let weightKg = sample.quantity.doubleValue(for: .gramUnit(with: .kilo))
                    let dateString = formatter.string(from: sample.startDate)
                    
                    // Keep the most recent entry for each date
                    if entriesByDate[dateString] == nil {
                        entriesByDate[dateString] = WeightEntryCreate(
                            weightKg: weightKg,
                            date: dateString,
                            source: "healthkit",
                            notes: nil
                        )
                    }
                }
                
                continuation.resume(returning: Array(entriesByDate.values))
            }
            
            healthStore.execute(query)
        }
    }
    
    private func syncToBackend(entries: [WeightEntryCreate]) async throws {
        guard let session = try? await supabase.auth.session else {
            throw HealthKitError.notAuthorized
        }
        
        struct WeightUpsert: Encodable {
            let user_id: String
            let weight_kg: Double
            let date: String
            let source: String
            let notes: String?
        }
        
        // Convert entries to upsert format with user_id
        let upsertEntries = entries.map { entry in
            WeightUpsert(
                user_id: session.user.id.uuidString,
                weight_kg: entry.weightKg,
                date: entry.date,
                source: entry.source,
                notes: entry.notes
            )
        }
        
        // Upsert to weight_entries table
        try await supabase
            .from("weight_entries")
            .upsert(upsertEntries, onConflict: "user_id,date")
            .execute()
        
        print("✅ Synced \(entries.count) weight entries to Supabase")
    }
    
    func writeWeight(_ weightKg: Double, date: Date = Date()) async throws {
        guard isAuthorized else {
            throw HealthKitError.notAuthorized
        }
        
        let weightType = HKQuantityType(.bodyMass)
        let quantity = HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: weightKg)
        let sample = HKQuantitySample(
            type: weightType,
            quantity: quantity,
            start: date,
            end: date
        )
        
        try await healthStore.save(sample)
        HapticManager.shared.notification(type: .success)
    }
}

// MARK: - Errors

enum HealthKitError: Error, LocalizedError {
    case notAuthorized
    case invalidDate
    case noData
    
    var errorDescription: String? {
        switch self {
        case .notAuthorized: return "HealthKit access not authorized"
        case .invalidDate: return "Invalid date range"
        case .noData: return "No data found"
        }
    }
}

