import SwiftUI
import Charts

struct ExerciseStatsView: View {
    @StateObject private var viewModel = ExerciseStatsViewModel()
    @State private var selectedExercise: ExerciseOption?
    @State private var timeRange: TimeRange = .threeMonths
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    // Exercise Picker
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Select Exercise")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                        
                        Menu {
                            ForEach(viewModel.exercises) { exercise in
                                Button(exercise.name) {
                                    selectedExercise = exercise
                                    Task {
                                        await viewModel.fetchExerciseData(exerciseId: exercise.id, range: timeRange)
                                    }
                                }
                            }
                        } label: {
                            HStack {
                                Text(selectedExercise?.name ?? "Choose an exercise")
                                    .foregroundStyle(selectedExercise == nil ? .secondary : .primary)
                                Spacer()
                                Image(systemName: "chevron.down")
                                    .foregroundStyle(.secondary)
                            }
                            .padding()
                            .background(Color(.systemGray6))
                            .cornerRadius(12)
                        }
                    }
                    .padding(.horizontal)
                    
                    // Time Range Picker
                    Picker("Time Range", selection: $timeRange) {
                        Text("1M").tag(TimeRange.oneMonth)
                        Text("3M").tag(TimeRange.threeMonths)
                        Text("6M").tag(TimeRange.sixMonths)
                        Text("1Y").tag(TimeRange.oneYear)
                        Text("All").tag(TimeRange.all)
                    }
                    .pickerStyle(.segmented)
                    .padding(.horizontal)
                    .onChange(of: timeRange) { _, newValue in
                        if let exercise = selectedExercise {
                            Task {
                                await viewModel.fetchExerciseData(exerciseId: exercise.id, range: newValue)
                            }
                        }
                    }
                    
                    if let exercise = selectedExercise {
                        if viewModel.isLoading {
                            ProgressView()
                                .frame(height: 300)
                        } else if viewModel.progressData.isEmpty {
                            ContentUnavailableView(
                                "No Data Yet",
                                systemImage: "chart.line.downtrend.xyaxis",
                                description: Text("Start logging \(exercise.name) to see your progress")
                            )
                            .frame(height: 300)
                        } else {
                            // Weight Progress Chart
                            WeightProgressChart(data: viewModel.progressData, exerciseName: exercise.name)
                            
                            // Volume Progress Chart
                            VolumeProgressChart(data: viewModel.progressData)
                            
                            // Stats Summary Cards
                            ExerciseStatsSummary(stats: viewModel.exerciseStats)
                            
                            // Personal Records
                            if !viewModel.personalRecords.isEmpty {
                                PersonalRecordsSection(records: viewModel.personalRecords)
                            }
                            
                            // Recent Sessions
                            if !viewModel.recentSessions.isEmpty {
                                RecentSessionsSection(sessions: viewModel.recentSessions)
                            }
                        }
                    } else {
                        // Top Exercises Overview
                        TopExercisesOverview(exercises: viewModel.topExercises)
                    }
                }
                .padding(.vertical)
            }
            .navigationTitle("Exercise Stats")
        }
        .task {
            await viewModel.fetchExercises()
            await viewModel.fetchTopExercises()
        }
    }
}

// MARK: - Weight Progress Chart
struct WeightProgressChart: View {
    let data: [ExerciseProgressPoint]
    let exerciseName: String
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Weight Progress")
                    .font(.headline)
                Spacer()
                if let maxWeight = data.map({ $0.maxWeight }).max() {
                    Text("Max: \(String(format: "%.1f", maxWeight)) kg")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            
            // Guard against empty data which causes range errors
            if data.isEmpty {
                ContentUnavailableView(
                    "No Data",
                    systemImage: "chart.line.uptrend.xyaxis",
                    description: Text("Log workouts to see progress")
                )
                .frame(height: 200)
            } else if data.count < 2 {
                // Single data point - show message instead of chart to avoid Range errors
                VStack(spacing: 8) {
                    Image(systemName: "chart.line.uptrend.xyaxis")
                        .font(.largeTitle)
                        .foregroundStyle(.secondary)
                    Text("Need more data")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    if let point = data.first {
                        Text("Current: \(String(format: "%.1f", point.maxWeight)) kg")
                            .font(.subheadline)
                            .fontWeight(.medium)
                    }
                }
                .frame(height: 200)
            } else {
            
            Chart(data) { point in
                LineMark(
                    x: .value("Date", point.date),
                    y: .value("Weight", point.maxWeight)
                )
                .foregroundStyle(Color.pulseGreen)
                .interpolationMethod(.catmullRom)
                
                AreaMark(
                    x: .value("Date", point.date),
                    y: .value("Weight", point.maxWeight)
                )
                .foregroundStyle(
                    LinearGradient(
                        colors: [Color.pulseGreen.opacity(0.3), Color.pulseGreen.opacity(0.05)],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
                .interpolationMethod(.catmullRom)
                
                PointMark(
                    x: .value("Date", point.date),
                    y: .value("Weight", point.maxWeight)
                )
                .foregroundStyle(Color.pulseGreen)
                .symbolSize(30)
            }
            .chartYScale(domain: safeYDomain(for: data.map { $0.maxWeight }))
            .chartYAxis {
                AxisMarks(position: .leading) { value in
                    AxisValueLabel {
                        if let kg = value.as(Double.self) {
                            Text("\(Int(kg)) kg")
                                .font(.caption2)
                        }
                    }
                    AxisGridLine()
                }
            }
            .chartXAxis {
                AxisMarks(values: .stride(by: .day, count: 7)) { value in
                    AxisValueLabel(format: .dateTime.month(.abbreviated).day())
                    AxisGridLine()
                }
            }
            .frame(height: 200)
            } // End of else block for empty data check
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
    
    // Safe Y-axis domain that prevents Range errors when min == max
    private func safeYDomain(for values: [Double]) -> ClosedRange<Double> {
        let minVal = values.min() ?? 0
        let maxVal = values.max() ?? 100
        
        if minVal == maxVal {
            // Add padding when all values are the same
            return (minVal - 5)...(maxVal + 5)
        }
        
        // Add 10% padding
        let padding = (maxVal - minVal) * 0.1
        return (minVal - padding)...(maxVal + padding)
    }
}

// MARK: - Volume Progress Chart
struct VolumeProgressChart: View {
    let data: [ExerciseProgressPoint]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Volume Progress")
                    .font(.headline)
                Spacer()
                Text("Sets × Reps × Weight")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            
            if data.count < 2 {
                VStack(spacing: 8) {
                    Image(systemName: "chart.bar.fill")
                        .font(.largeTitle)
                        .foregroundStyle(.secondary)
                    Text(data.isEmpty ? "No volume data yet" : "Need more data for chart")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    if let point = data.first {
                        Text("Current: \(formatVolume(point.totalVolume))")
                            .font(.subheadline)
                            .fontWeight(.medium)
                    }
                }
                .frame(height: 150)
            } else {
            
            Chart(data) { point in
                BarMark(
                    x: .value("Date", point.date),
                    y: .value("Volume", point.totalVolume)
                )
                .foregroundStyle(Color.blue.opacity(0.7))
                .cornerRadius(4)
            }
            .chartYScale(domain: safeVolumeDomain)
            .chartYAxis {
                AxisMarks(position: .leading) { value in
                    AxisValueLabel {
                        if let vol = value.as(Double.self) {
                            Text(formatVolume(vol))
                                .font(.caption2)
                        }
                    }
                    AxisGridLine()
                }
            }
            .chartXAxis {
                AxisMarks(values: .stride(by: .day, count: 7)) { value in
                    AxisValueLabel(format: .dateTime.month(.abbreviated).day())
                    AxisGridLine()
                }
            }
            .frame(height: 150)
            } // End else
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
    
    private func formatVolume(_ vol: Double) -> String {
        if vol >= 1000 {
            return String(format: "%.1fk", vol / 1000)
        }
        return String(format: "%.0f", vol)
    }
    
    // Safe Y-axis domain for volume
    private var safeVolumeDomain: ClosedRange<Double> {
        let volumes = data.map { $0.totalVolume }
        let minVal = volumes.min() ?? 0
        let maxVal = volumes.max() ?? 1000
        
        if minVal == maxVal {
            return 0...(maxVal + 100)
        }
        
        return 0...(maxVal * 1.1)
    }
}

// MARK: - Exercise Stats Summary
struct ExerciseStatsSummary: View {
    let stats: ExerciseStats
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Statistics")
                .font(.headline)
            
            LazyVGrid(columns: [
                GridItem(.flexible()),
                GridItem(.flexible())
            ], spacing: 12) {
                ExerciseStatBox(title: "Best Weight", value: "\(String(format: "%.1f", stats.maxWeight)) kg", icon: "trophy.fill", color: .yellow)
                ExerciseStatBox(title: "Total Sessions", value: "\(stats.totalSessions)", icon: "calendar", color: .blue)
                ExerciseStatBox(title: "Total Sets", value: "\(stats.totalSets)", icon: "number.circle", color: .purple)
                ExerciseStatBox(title: "Avg Reps", value: String(format: "%.1f", stats.avgReps), icon: "repeat", color: .orange)
                ExerciseStatBox(title: "Progress", value: "\(stats.progressPercent >= 0 ? "+" : "")\(String(format: "%.0f", stats.progressPercent))%", icon: "chart.line.uptrend.xyaxis", color: stats.progressPercent >= 0 ? .green : .red)
                ExerciseStatBox(title: "Est. 1RM", value: "\(String(format: "%.1f", stats.estimated1RM)) kg", icon: "figure.strengthtraining.traditional", color: .pulseGreen)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
}

struct ExerciseStatBox: View {
    let title: String
    let value: String
    let icon: String
    let color: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: icon)
                    .foregroundStyle(color)
                    .font(.caption)
                Spacer()
            }
            Text(value)
                .font(.title3)
                .fontWeight(.bold)
            Text(title)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(12)
    }
}

// MARK: - Personal Records Section
struct PersonalRecordsSection: View {
    let records: [PRRecord]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Image(systemName: "trophy.fill")
                    .foregroundStyle(.yellow)
                Text("Personal Records")
                    .font(.headline)
            }
            
            ForEach(records) { record in
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(String(format: "%.1f", record.weightKg)) kg × \(record.reps) reps")
                            .font(.subheadline)
                            .fontWeight(.medium)
                        Text(record.formattedDate)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer()
                    Text("Est. 1RM: \(String(format: "%.1f", record.estimated1RM)) kg")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .padding()
                .background(Color(.systemGray6))
                .cornerRadius(8)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
}

// MARK: - Recent Sessions Section
struct RecentSessionsSection: View {
    let sessions: [ExerciseSession]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Recent Sessions")
                .font(.headline)
            
            ForEach(sessions) { session in
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text(session.formattedDate)
                            .font(.subheadline)
                            .fontWeight(.medium)
                        Spacer()
                        Text("\(session.sets.count) sets")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    
                    HStack(spacing: 8) {
                        ForEach(Array(session.sets.enumerated()), id: \.offset) { index, set in
                            VStack(spacing: 2) {
                                Text("\(String(format: "%.0f", set.weightKg))")
                                    .font(.caption)
                                    .fontWeight(.medium)
                                Text("×\(set.reps)")
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                            }
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(set.isPR ? Color.yellow.opacity(0.2) : Color(.systemGray6))
                            .cornerRadius(6)
                            .overlay(
                                RoundedRectangle(cornerRadius: 6)
                                    .stroke(set.isPR ? Color.yellow : Color.clear, lineWidth: 1)
                            )
                        }
                    }
                }
                .padding()
                .background(Color(.systemGray6))
                .cornerRadius(8)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
}

// MARK: - Top Exercises Overview
struct TopExercisesOverview: View {
    let exercises: [TopExercise]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Your Top Exercises")
                .font(.headline)
                .padding(.horizontal)
            
            if exercises.isEmpty {
                ContentUnavailableView(
                    "No Exercise Data",
                    systemImage: "dumbbell",
                    description: Text("Start logging workouts to see your top exercises")
                )
                .frame(height: 200)
            } else {
                ForEach(exercises) { exercise in
                    TopExerciseCard(exercise: exercise)
                        .padding(.horizontal)
                }
            }
        }
    }
}

struct TopExerciseCard: View {
    let exercise: TopExercise
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(exercise.name)
                        .font(.headline)
                    Text("\(exercise.totalSessions) sessions • \(exercise.totalSets) total sets")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 4) {
                    Text("\(String(format: "%.1f", exercise.maxWeight)) kg")
                        .font(.title3)
                        .fontWeight(.bold)
                        .foregroundStyle(Color.pulseGreen)
                    Text("best")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
            
            // Mini progress indicator
            if exercise.progressPercent != 0 {
                HStack {
                    Image(systemName: exercise.progressPercent > 0 ? "arrow.up.right" : "arrow.down.right")
                        .foregroundStyle(exercise.progressPercent > 0 ? .green : .red)
                        .font(.caption)
                    Text("\(exercise.progressPercent > 0 ? "+" : "")\(String(format: "%.0f", exercise.progressPercent))% from first session")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(12)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
    }
}

// MARK: - Models
enum TimeRange: String, CaseIterable {
    case oneMonth = "1M"
    case threeMonths = "3M"
    case sixMonths = "6M"
    case oneYear = "1Y"
    case all = "All"
    
    var days: Int? {
        switch self {
        case .oneMonth: return 30
        case .threeMonths: return 90
        case .sixMonths: return 180
        case .oneYear: return 365
        case .all: return nil
        }
    }
}

struct ExerciseOption: Identifiable {
    let id: String
    let name: String
}

struct ExerciseProgressPoint: Identifiable {
    let id = UUID()
    let date: Date
    let maxWeight: Double
    let totalVolume: Double
    let totalReps: Int
    let totalSets: Int
}

struct ExerciseStats {
    var maxWeight: Double = 0
    var totalSessions: Int = 0
    var totalSets: Int = 0
    var avgReps: Double = 0
    var progressPercent: Double = 0
    var estimated1RM: Double = 0
}

struct PRRecord: Identifiable {
    let id: String
    let weightKg: Double
    let reps: Int
    let date: Date
    
    var formattedDate: String {
        let formatter = DateFormatter()
        formatter.dateStyle = .medium
        return formatter.string(from: date)
    }
    
    var estimated1RM: Double {
        // Brzycki formula - cap at 30 reps for formula validity
        if reps == 1 { return weightKg }
        let safeReps = min(reps, 30)  // Formula breaks down above ~30 reps
        let divisor = 37 - Double(safeReps)
        guard divisor > 0 else { return weightKg }
        return weightKg * (36 / divisor)
    }
}

struct ExerciseSession: Identifiable {
    let id = UUID()
    let date: Date
    let sets: [SessionSet]
    
    var formattedDate: String {
        let formatter = DateFormatter()
        formatter.dateFormat = "MMM d, yyyy"
        return formatter.string(from: date)
    }
}

struct SessionSet {
    let weightKg: Double
    let reps: Int
    let isPR: Bool
}

struct TopExercise: Identifiable {
    let id: String
    let name: String
    let maxWeight: Double
    let totalSessions: Int
    let totalSets: Int
    let progressPercent: Double
}

// MARK: - ViewModel
@MainActor
class ExerciseStatsViewModel: ObservableObject {
    @Published var exercises: [ExerciseOption] = []
    @Published var progressData: [ExerciseProgressPoint] = []
    @Published var exerciseStats = ExerciseStats()
    @Published var personalRecords: [PRRecord] = []
    @Published var recentSessions: [ExerciseSession] = []
    @Published var topExercises: [TopExercise] = []
    @Published var isLoading = false
    
    func fetchExercises() async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            struct ExerciseRow: Decodable {
                let exercise_name: String
            }
            
            // Get unique exercises from workout_sets
            let sets: [ExerciseRow] = try await supabase
                .from("workout_sets")
                .select("exercise_name")
                .execute()
                .value
            
            let uniqueNames = Set(sets.map { $0.exercise_name })
            exercises = uniqueNames.sorted().map { ExerciseOption(id: $0, name: $0) }
            
        } catch {
            print("❌ Error fetching exercises: \(error)")
        }
    }
    
    func fetchExerciseData(exerciseId: String, range: TimeRange) async {
        isLoading = true
        defer { isLoading = false }
        
        guard let session = try? await supabase.auth.session else { return }
        let userId = session.user.id.uuidString
        
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        
        var startDate: String? = nil
        if let days = range.days {
            let date = Calendar.current.date(byAdding: .day, value: -days, to: Date())!
            startDate = formatter.string(from: date)
        }
        
        do {
            struct SetRow: Decodable {
                let id: String
                let workout_id: String
                let weight_kg: Double
                let reps: Int
                let is_warmup: Bool?
                let is_pr: Bool?
                let created_at: String?
            }
            
            // Fetch all sets for this exercise
            var query = supabase
                .from("workout_sets")
                .select("id, workout_id, weight_kg, reps, is_warmup, is_pr, created_at")
                .eq("exercise_name", value: exerciseId)
            
            if let start = startDate {
                query = query.gte("created_at", value: start)
            }
            
            let sets: [SetRow] = try await query
                .order("created_at", ascending: true)
                .execute()
                .value
            
            // Group by date
            let isoFormatter = ISO8601DateFormatter()
            let dateFormatter = DateFormatter()
            dateFormatter.dateFormat = "yyyy-MM-dd"
            
            var dataByDate: [String: [SetRow]] = [:]
            for set in sets {
                guard let dateStr = set.created_at,
                      let date = isoFormatter.date(from: dateStr) else { continue }
                let dayStr = dateFormatter.string(from: date)
                if dataByDate[dayStr] == nil {
                    dataByDate[dayStr] = []
                }
                dataByDate[dayStr]?.append(set)
            }
            
            // Create progress points
            progressData = dataByDate.keys.sorted().compactMap { dayStr -> ExerciseProgressPoint? in
                guard let sets = dataByDate[dayStr],
                      let date = dateFormatter.date(from: dayStr) else { return nil }
                
                let workingSets = sets.filter { $0.is_warmup != true }
                let maxWeight = workingSets.map { $0.weight_kg }.max() ?? 0
                let totalVolume = workingSets.reduce(0) { $0 + ($1.weight_kg * Double($1.reps)) }
                let totalReps = workingSets.reduce(0) { $0 + $1.reps }
                
                return ExerciseProgressPoint(
                    date: date,
                    maxWeight: maxWeight,
                    totalVolume: totalVolume,
                    totalReps: totalReps,
                    totalSets: workingSets.count
                )
            }
            
            // Calculate stats
            let workingSets = sets.filter { $0.is_warmup != true }
            exerciseStats.maxWeight = workingSets.map { $0.weight_kg }.max() ?? 0
            exerciseStats.totalSessions = Set(workingSets.map { $0.workout_id }).count
            exerciseStats.totalSets = workingSets.count
            exerciseStats.avgReps = workingSets.isEmpty ? 0 : Double(workingSets.reduce(0) { $0 + $1.reps }) / Double(workingSets.count)
            
            // Calculate progress (first vs last session)
            if let firstMax = progressData.first?.maxWeight, let lastMax = progressData.last?.maxWeight, firstMax > 0 {
                exerciseStats.progressPercent = ((lastMax - firstMax) / firstMax) * 100
            }
            
            // Estimated 1RM (Brzycki formula)
            // Helper function to safely calculate 1RM
            func calculate1RM(weight: Double, reps: Int) -> Double {
                if reps <= 1 { return weight }
                let safeReps = min(reps, 30)  // Formula breaks down above ~30 reps
                let divisor = 37 - Double(safeReps)
                guard divisor > 0 else { return weight }
                return weight * (36 / divisor)
            }
            
            if let bestSet = workingSets.max(by: { calculate1RM(weight: $0.weight_kg, reps: $0.reps) < calculate1RM(weight: $1.weight_kg, reps: $1.reps) }) {
                exerciseStats.estimated1RM = calculate1RM(weight: bestSet.weight_kg, reps: bestSet.reps)
            }
            
            // Personal records
            let prSets = workingSets.filter { $0.is_pr == true }
            personalRecords = prSets.compactMap { set -> PRRecord? in
                guard let dateStr = set.created_at,
                      let date = isoFormatter.date(from: dateStr) else { return nil }
                return PRRecord(id: set.id, weightKg: set.weight_kg, reps: set.reps, date: date)
            }.sorted { $0.date > $1.date }
            
            // Recent sessions (group by workout)
            var sessionsByWorkout: [String: [SetRow]] = [:]
            for set in workingSets {
                if sessionsByWorkout[set.workout_id] == nil {
                    sessionsByWorkout[set.workout_id] = []
                }
                sessionsByWorkout[set.workout_id]?.append(set)
            }
            
            recentSessions = sessionsByWorkout.keys.compactMap { workoutId -> ExerciseSession? in
                guard let sets = sessionsByWorkout[workoutId],
                      let firstSet = sets.first,
                      let dateStr = firstSet.created_at,
                      let date = isoFormatter.date(from: dateStr) else { return nil }
                
                return ExerciseSession(
                    date: date,
                    sets: sets.map { SessionSet(weightKg: $0.weight_kg, reps: $0.reps, isPR: $0.is_pr == true) }
                )
            }
            .sorted { $0.date > $1.date }
            .prefix(5)
            .map { $0 }
            
        } catch {
            print("❌ Error fetching exercise data: \(error)")
        }
    }
    
    func fetchTopExercises() async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            struct SetRow: Decodable {
                let exercise_name: String
                let workout_id: String
                let weight_kg: Double
                let is_warmup: Bool?
                let created_at: String?
            }
            
            let sets: [SetRow] = try await supabase
                .from("workout_sets")
                .select("exercise_name, workout_id, weight_kg, is_warmup, created_at")
                .order("created_at", ascending: true)
                .execute()
                .value
            
            // Group by exercise
            var exerciseData: [String: [SetRow]] = [:]
            for set in sets where set.is_warmup != true {
                if exerciseData[set.exercise_name] == nil {
                    exerciseData[set.exercise_name] = []
                }
                exerciseData[set.exercise_name]?.append(set)
            }
            
            // Calculate top exercises
            topExercises = exerciseData.keys.compactMap { name -> TopExercise? in
                guard let sets = exerciseData[name], !sets.isEmpty else { return nil }
                
                let maxWeight = sets.map { $0.weight_kg }.max() ?? 0
                let totalSessions = Set(sets.map { $0.workout_id }).count
                let totalSets = sets.count
                
                // Calculate progress
                let sortedByDate = sets.sorted { $0.created_at ?? "" < $1.created_at ?? "" }
                let firstWeight = sortedByDate.first?.weight_kg ?? 0
                let lastWeight = sortedByDate.last?.weight_kg ?? 0
                let progress = firstWeight > 0 ? ((lastWeight - firstWeight) / firstWeight) * 100 : 0
                
                return TopExercise(
                    id: name,
                    name: name,
                    maxWeight: maxWeight,
                    totalSessions: totalSessions,
                    totalSets: totalSets,
                    progressPercent: progress
                )
            }
            .sorted { $0.totalSets > $1.totalSets }
            .prefix(10)
            .map { $0 }
            
        } catch {
            print("❌ Error fetching top exercises: \(error)")
        }
    }
}

#Preview {
    ExerciseStatsView()
}

