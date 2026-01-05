import SwiftUI
import Charts

struct ProgramStatsView: View {
    @StateObject private var viewModel = ProgramStatsViewModel()
    @State private var selectedProgram: ProgramSummary?
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    // Program Selector
                    if viewModel.programs.isEmpty && !viewModel.isLoading {
                        ContentUnavailableView(
                            "No Programs Yet",
                            systemImage: "calendar.badge.plus",
                            description: Text("Activate a split to start tracking your program progress")
                        )
                    } else {
                        // Program Pills
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 10) {
                                ForEach(viewModel.programs) { program in
                                    ProgramPill(
                                        program: program,
                                        isSelected: selectedProgram?.id == program.id
                                    )
                                    .onTapGesture {
                                        selectedProgram = program
                                        Task {
                                            await viewModel.fetchProgramStats(programId: program.id)
                                        }
                                    }
                                }
                            }
                            .padding(.horizontal)
                        }
                        
                        if let program = selectedProgram {
                            if viewModel.isLoadingStats {
                                ProgressView()
                                    .frame(height: 300)
                            } else {
                                // Program Overview Card
                                ProgramOverviewCard(program: program, stats: viewModel.programStats)
                                
                                // Body Weight Progress
                                if !viewModel.weightData.isEmpty {
                                    WeightDuringProgramChart(data: viewModel.weightData, program: program)
                                }
                                
                                // Exercise Progress During Program
                                if !viewModel.exerciseProgressData.isEmpty {
                                    ExercisesProgressCard(exercises: viewModel.exerciseProgressData)
                                }
                                
                                // Workout Completion Rate
                                if viewModel.programStats.totalWorkouts > 0 {
                                    WorkoutCompletionCard(stats: viewModel.programStats)
                                }
                                
                                // Weekly Volume Chart
                                if !viewModel.weeklyVolumeData.isEmpty {
                                    WeeklyVolumeChart(data: viewModel.weeklyVolumeData)
                                }
                            }
                        } else {
                            // All-Time Overview
                            AllTimeOverview(stats: viewModel.allTimeStats)
                        }
                    }
                }
                .padding(.vertical)
            }
            .navigationTitle("Program Stats")
            .refreshable {
                await viewModel.fetchPrograms()
            }
        }
        .task {
            await viewModel.fetchPrograms()
            await viewModel.fetchAllTimeStats()
        }
    }
}

// MARK: - Program Pill
struct ProgramPill: View {
    let program: ProgramSummary
    let isSelected: Bool
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(program.name)
                .font(.subheadline)
                .fontWeight(isSelected ? .semibold : .regular)
            Text(program.dateRange)
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(isSelected ? Color.pulseGreen : Color(.systemGray6))
        .foregroundStyle(isSelected ? .white : .primary)
        .cornerRadius(20)
    }
}

// MARK: - Program Overview Card
struct ProgramOverviewCard: View {
    let program: ProgramSummary
    let stats: ProgramStatsSummary
    
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            // Header
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(program.name)
                        .font(.title2)
                        .fontWeight(.bold)
                    HStack(spacing: 8) {
                        Label(program.dateRange, systemImage: "calendar")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        if program.isActive {
                            Text("Active")
                                .font(.caption2)
                                .fontWeight(.medium)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 2)
                                .background(Color.green.opacity(0.2))
                                .foregroundStyle(.green)
                                .cornerRadius(4)
                        }
                    }
                }
                Spacer()
                Text("\(program.durationWeeks) weeks")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            
            Divider()
            
            // Stats Grid
            LazyVGrid(columns: [
                GridItem(.flexible()),
                GridItem(.flexible()),
                GridItem(.flexible())
            ], spacing: 16) {
                ProgramStatItem(
                    title: "Start Weight",
                    value: stats.startWeight != nil ? "\(String(format: "%.1f", stats.startWeight!)) kg" : "—",
                    icon: "scalemass"
                )
                ProgramStatItem(
                    title: "Current",
                    value: stats.currentWeight != nil ? "\(String(format: "%.1f", stats.currentWeight!)) kg" : "—",
                    icon: "scalemass.fill"
                )
                ProgramStatItem(
                    title: "Change",
                    value: stats.weightChange != nil ? "\(stats.weightChange! >= 0 ? "+" : "")\(String(format: "%.1f", stats.weightChange!)) kg" : "—",
                    icon: stats.weightChange ?? 0 >= 0 ? "arrow.up.circle.fill" : "arrow.down.circle.fill",
                    valueColor: stats.weightChange ?? 0 >= 0 ? .green : .red
                )
                ProgramStatItem(
                    title: "Workouts",
                    value: "\(stats.totalWorkouts)",
                    icon: "figure.strengthtraining.traditional"
                )
                ProgramStatItem(
                    title: "Total Volume",
                    value: formatVolume(stats.totalVolume),
                    icon: "chart.bar.fill"
                )
                ProgramStatItem(
                    title: "PRs Hit",
                    value: "\(stats.prsHit)",
                    icon: "trophy.fill",
                    valueColor: .yellow
                )
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
    
    private func formatVolume(_ vol: Double) -> String {
        if vol >= 1000000 {
            return String(format: "%.1fM", vol / 1000000)
        } else if vol >= 1000 {
            return String(format: "%.1fK", vol / 1000)
        }
        return String(format: "%.0f", vol)
    }
}

struct ProgramStatItem: View {
    let title: String
    let value: String
    let icon: String
    var valueColor: Color = .primary
    
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: icon)
                .font(.title3)
                .foregroundStyle(Color.pulseGreen)
            Text(value)
                .font(.headline)
                .foregroundStyle(valueColor)
            Text(title)
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
    }
}

// MARK: - Weight During Program Chart
struct WeightDuringProgramChart: View {
    let data: [WeightDataPoint]
    let program: ProgramSummary
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Body Weight Progress")
                    .font(.headline)
                Spacer()
                if let change = calculateChange() {
                    Text("\(change >= 0 ? "+" : "")\(String(format: "%.1f", change)) kg")
                        .font(.caption)
                        .fontWeight(.medium)
                        .foregroundStyle(change >= 0 ? .green : .red)
                }
            }
            
            // Guard against empty data or single point which causes Range errors
            if data.count < 2 {
                ContentUnavailableView(
                    "Not Enough Data",
                    systemImage: "chart.line.uptrend.xyaxis",
                    description: Text("Log more weight entries to see your progress")
                )
                .frame(height: 180)
            } else {
            
            Chart(data) { point in
                LineMark(
                    x: .value("Date", point.date),
                    y: .value("Weight", point.weightKg)
                )
                .foregroundStyle(Color.pulseGreen)
                .interpolationMethod(.catmullRom)
                
                AreaMark(
                    x: .value("Date", point.date),
                    y: .value("Weight", point.weightKg)
                )
                .foregroundStyle(
                    LinearGradient(
                        colors: [Color.pulseGreen.opacity(0.3), Color.pulseGreen.opacity(0.05)],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
                .interpolationMethod(.catmullRom)
            }
            .chartYScale(domain: chartYDomain) // Use safe domain
            .chartYAxis {
                AxisMarks(position: .leading) { value in
                    AxisValueLabel {
                        if let kg = value.as(Double.self) {
                            Text("\(String(format: "%.0f", kg))")
                                .font(.caption2)
                        }
                    }
                    AxisGridLine()
                }
            }
            .frame(height: 180)
            } // End else
            
            // Start and End annotations
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Started")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    if let first = data.first {
                        Text("\(String(format: "%.1f", first.weightKg)) kg")
                            .font(.caption)
                            .fontWeight(.medium)
                    }
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    Text("Current")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    if let last = data.last {
                        Text("\(String(format: "%.1f", last.weightKg)) kg")
                            .font(.caption)
                            .fontWeight(.medium)
                    }
                }
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
    
    private func calculateChange() -> Double? {
        guard let first = data.first?.weightKg, let last = data.last?.weightKg else { return nil }
        return last - first
    }
    
    // Safe Y-axis domain that prevents Range errors when min == max
    private var chartYDomain: ClosedRange<Double> {
        let weights = data.map { $0.weightKg }
        let minVal = weights.min() ?? 0
        let maxVal = weights.max() ?? 100
        
        if minVal == maxVal {
            // Add padding when all values are the same
            return (minVal - 5)...(maxVal + 5)
        }
        
        // Add 10% padding
        let padding = (maxVal - minVal) * 0.1
        return (minVal - padding)...(maxVal + padding)
    }
}

// MARK: - Exercises Progress Card
struct ExercisesProgressCard: View {
    let exercises: [ExerciseProgressDuringProgram]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Exercise Progress")
                .font(.headline)
            
            ForEach(exercises) { exercise in
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text(exercise.name)
                            .font(.subheadline)
                            .fontWeight(.medium)
                        Spacer()
                        Text("\(exercise.progressPercent >= 0 ? "+" : "")\(String(format: "%.0f", exercise.progressPercent))%")
                            .font(.caption)
                            .fontWeight(.medium)
                            .foregroundStyle(exercise.progressPercent >= 0 ? .green : .red)
                    }
                    
                    HStack(spacing: 20) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Start")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                            Text("\(String(format: "%.1f", exercise.startWeight)) kg")
                                .font(.caption)
                        }
                        
                        Image(systemName: "arrow.right")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Current")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                            Text("\(String(format: "%.1f", exercise.currentWeight)) kg")
                                .font(.caption)
                                .fontWeight(.medium)
                        }
                        
                        Spacer()
                        
                        // Mini chart
                        if exercise.dataPoints.count > 1 {
                            let minW = exercise.dataPoints.map { $0.weight }.min() ?? 0
                            let maxW = exercise.dataPoints.map { $0.weight }.max() ?? 100
                            let safeDomain = minW == maxW ? (minW - 5)...(maxW + 5) : minW...maxW
                            
                            Chart(exercise.dataPoints) { point in
                                LineMark(
                                    x: .value("Date", point.date),
                                    y: .value("Weight", point.weight)
                                )
                                .foregroundStyle(exercise.progressPercent >= 0 ? Color.green : Color.red)
                            }
                            .chartYScale(domain: safeDomain)
                            .chartXAxis(.hidden)
                            .chartYAxis(.hidden)
                            .frame(width: 60, height: 30)
                        }
                    }
                }
                .padding()
                .background(Color(.systemGray6))
                .cornerRadius(10)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
}

// MARK: - Workout Completion Card
struct WorkoutCompletionCard: View {
    let stats: ProgramStatsSummary
    
    var completionRate: Double {
        guard stats.plannedWorkouts > 0 else { return 0 }
        return Double(stats.totalWorkouts) / Double(stats.plannedWorkouts) * 100
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Workout Consistency")
                .font(.headline)
            
            HStack(spacing: 20) {
                // Completion Ring
                ZStack {
                    Circle()
                        .stroke(Color(.systemGray5), lineWidth: 8)
                    
                    Circle()
                        .trim(from: 0, to: min(completionRate / 100, 1))
                        .stroke(Color.pulseGreen, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    
                    VStack(spacing: 2) {
                        Text("\(Int(completionRate))%")
                            .font(.title2)
                            .fontWeight(.bold)
                        Text("complete")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                }
                .frame(width: 100, height: 100)
                
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        Circle()
                            .fill(Color.pulseGreen)
                            .frame(width: 8, height: 8)
                        Text("Completed")
                            .font(.caption)
                        Spacer()
                        Text("\(stats.totalWorkouts)")
                            .font(.caption)
                            .fontWeight(.medium)
                    }
                    
                    HStack {
                        Circle()
                            .fill(Color(.systemGray5))
                            .frame(width: 8, height: 8)
                        Text("Planned")
                            .font(.caption)
                        Spacer()
                        Text("\(stats.plannedWorkouts)")
                            .font(.caption)
                            .fontWeight(.medium)
                    }
                    
                    Divider()
                    
                    HStack {
                        Image(systemName: "clock")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Text("Avg Duration")
                            .font(.caption)
                        Spacer()
                        Text("\(stats.avgWorkoutMinutes) min")
                            .font(.caption)
                            .fontWeight(.medium)
                    }
                }
                .frame(maxWidth: .infinity)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
}

// MARK: - Weekly Volume Chart
struct WeeklyVolumeChart: View {
    let data: [WeeklyVolumePoint]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Weekly Volume")
                .font(.headline)
            
            if data.isEmpty {
                ContentUnavailableView(
                    "No Volume Data",
                    systemImage: "chart.bar.fill",
                    description: Text("Complete workouts to track weekly volume")
                )
                .frame(height: 150)
            } else {
                Chart(data) { point in
                    BarMark(
                        x: .value("Week", "W\(point.weekNumber)"),
                        y: .value("Volume", point.volume)
                    )
                    .foregroundStyle(Color.pulseGreen.opacity(0.8))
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
                .frame(height: 150)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
        .padding(.horizontal)
    }
    
    private var safeVolumeDomain: ClosedRange<Double> {
        let volumes = data.map { $0.volume }
        let maxVal = volumes.max() ?? 1000
        return 0...(maxVal * 1.1)
    }
    
    private func formatVolume(_ vol: Double) -> String {
        if vol >= 1000 {
            return String(format: "%.0fK", vol / 1000)
        }
        return String(format: "%.0f", vol)
    }
}

// MARK: - All Time Overview
struct AllTimeOverview: View {
    let stats: AllTimeStatsSummary
    
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("All-Time Overview")
                .font(.headline)
                .padding(.horizontal)
            
            LazyVGrid(columns: [
                GridItem(.flexible()),
                GridItem(.flexible())
            ], spacing: 12) {
                AllTimeStatCard(title: "Total Workouts", value: "\(stats.totalWorkouts)", icon: "figure.strengthtraining.traditional", color: .blue)
                AllTimeStatCard(title: "Total Volume", value: formatVolume(stats.totalVolume), icon: "chart.bar.fill", color: .purple)
                AllTimeStatCard(title: "PRs Achieved", value: "\(stats.totalPRs)", icon: "trophy.fill", color: .yellow)
                AllTimeStatCard(title: "Active Days", value: "\(stats.activeDays)", icon: "calendar", color: .green)
                AllTimeStatCard(title: "Most Trained", value: stats.mostTrainedMuscle, icon: "figure.arms.open", color: .orange)
                AllTimeStatCard(title: "Longest Streak", value: "\(stats.longestStreak) days", icon: "flame.fill", color: .red)
            }
            .padding(.horizontal)
        }
    }
    
    private func formatVolume(_ vol: Double) -> String {
        if vol >= 1000000 {
            return String(format: "%.1fM kg", vol / 1000000)
        } else if vol >= 1000 {
            return String(format: "%.0fK kg", vol / 1000)
        }
        return String(format: "%.0f kg", vol)
    }
}

struct AllTimeStatCard: View {
    let title: String
    let value: String
    let icon: String
    let color: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: icon)
                    .foregroundStyle(color)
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
        .background(Color(.systemBackground))
        .cornerRadius(12)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
    }
}

// MARK: - Models
struct ProgramSummary: Identifiable {
    let id: String
    let name: String
    let startDate: Date
    let endDate: Date?
    let isActive: Bool
    
    var dateRange: String {
        let formatter = DateFormatter()
        formatter.dateFormat = "MMM d, yyyy"
        let start = formatter.string(from: startDate)
        if let end = endDate {
            return "\(start) - \(formatter.string(from: end))"
        }
        return "\(start) - Present"
    }
    
    var durationWeeks: Int {
        let end = endDate ?? Date()
        let days = Calendar.current.dateComponents([.day], from: startDate, to: end).day ?? 0
        return max(1, days / 7)
    }
}

struct ProgramStatsSummary {
    var startWeight: Double?
    var currentWeight: Double?
    var weightChange: Double?
    var totalWorkouts: Int = 0
    var plannedWorkouts: Int = 0
    var totalVolume: Double = 0
    var prsHit: Int = 0
    var avgWorkoutMinutes: Int = 0
}

struct WeightDataPoint: Identifiable {
    let id = UUID()
    let date: Date
    let weightKg: Double
}

struct ExerciseProgressDuringProgram: Identifiable {
    let id = UUID()
    let name: String
    let startWeight: Double
    let currentWeight: Double
    let progressPercent: Double
    let dataPoints: [ExerciseDataPoint]
}

struct ExerciseDataPoint: Identifiable {
    let id = UUID()
    let date: Date
    let weight: Double
}

struct WeeklyVolumePoint: Identifiable {
    let id = UUID()
    let weekNumber: Int
    let volume: Double
}

struct AllTimeStatsSummary {
    var totalWorkouts: Int = 0
    var totalVolume: Double = 0
    var totalPRs: Int = 0
    var activeDays: Int = 0
    var mostTrainedMuscle: String = "—"
    var longestStreak: Int = 0
}

// MARK: - ViewModel
@MainActor
class ProgramStatsViewModel: ObservableObject {
    @Published var programs: [ProgramSummary] = []
    @Published var programStats = ProgramStatsSummary()
    @Published var weightData: [WeightDataPoint] = []
    @Published var exerciseProgressData: [ExerciseProgressDuringProgram] = []
    @Published var weeklyVolumeData: [WeeklyVolumePoint] = []
    @Published var allTimeStats = AllTimeStatsSummary()
    @Published var isLoading = false
    @Published var isLoadingStats = false
    
    func fetchPrograms() async {
        isLoading = true
        defer { isLoading = false }
        
        guard let session = try? await supabase.auth.session else { return }
        let userId = session.user.id.uuidString
        
        do {
            struct SplitRow: Decodable {
                let id: String
                let name: String
                let is_active: Bool
                let activated_at: String?
                let deactivated_at: String?
            }
            
            // Fetch splits with activation history
            let splits: [SplitRow] = try await supabase
                .from("gym_splits")
                .select("id, name, is_active, activated_at, deactivated_at")
                .eq("user_id", value: userId)
                .or("is_preset.eq.false,is_preset.is.null")
                .order("activated_at", ascending: false, nullsFirst: false)
                .execute()
                .value
            
            let isoFormatter = ISO8601DateFormatter()
            
            programs = splits.compactMap { split -> ProgramSummary? in
                let startDate: Date
                if let activated = split.activated_at, let date = isoFormatter.date(from: activated) {
                    startDate = date
                } else {
                    return nil // Skip splits without activation date
                }
                
                let endDate: Date?
                if let deactivated = split.deactivated_at {
                    endDate = isoFormatter.date(from: deactivated)
                } else {
                    endDate = nil
                }
                
                return ProgramSummary(
                    id: split.id,
                    name: split.name,
                    startDate: startDate,
                    endDate: endDate,
                    isActive: split.is_active
                )
            }
            
            // If no programs with activation dates, get active split as fallback
            if programs.isEmpty {
                let activeSplits: [SplitRow] = try await supabase
                    .from("gym_splits")
                    .select("id, name, is_active, activated_at, deactivated_at")
                    .eq("user_id", value: userId)
                    .eq("is_active", value: true)
                    .execute()
                    .value
                
                programs = activeSplits.map { split in
                    ProgramSummary(
                        id: split.id,
                        name: split.name,
                        startDate: Date().addingTimeInterval(-30 * 24 * 3600), // Default to 30 days ago
                        endDate: nil,
                        isActive: true
                    )
                }
            }
            
        } catch {
            print("❌ Error fetching programs: \(error)")
        }
    }
    
    func fetchProgramStats(programId: String) async {
        isLoadingStats = true
        defer { isLoadingStats = false }
        
        guard let session = try? await supabase.auth.session else { return }
        let userId = session.user.id.uuidString
        
        guard let program = programs.first(where: { $0.id == programId }) else { return }
        
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        let startDateStr = formatter.string(from: program.startDate)
        let endDateStr = formatter.string(from: program.endDate ?? Date())
        
        do {
            // Fetch weight data during program
            struct WeightRow: Decodable {
                let weight_kg: Double
                let date: String
            }
            
            let weights: [WeightRow] = try await supabase
                .from("weight_entries")
                .select("weight_kg, date")
                .eq("user_id", value: userId)
                .gte("date", value: startDateStr)
                .lte("date", value: endDateStr)
                .order("date", ascending: true)
                .execute()
                .value
            
            weightData = weights.compactMap { w -> WeightDataPoint? in
                guard let date = formatter.date(from: w.date) else { return nil }
                return WeightDataPoint(date: date, weightKg: w.weight_kg)
            }
            
            programStats.startWeight = weights.first?.weight_kg
            programStats.currentWeight = weights.last?.weight_kg
            if let start = weights.first?.weight_kg, let current = weights.last?.weight_kg {
                programStats.weightChange = current - start
            }
            
            // Fetch workouts during program
            struct WorkoutRow: Decodable {
                let id: String
                let duration_minutes: Int?
            }
            
            let workouts: [WorkoutRow] = try await supabase
                .from("workouts")
                .select("id, duration_minutes")
                .eq("user_id", value: userId)
                .gte("started_at", value: startDateStr)
                .not("ended_at", operator: .is, value: "null")
                .execute()
                .value
            
            programStats.totalWorkouts = workouts.count
            let durations = workouts.compactMap { $0.duration_minutes }
            programStats.avgWorkoutMinutes = durations.isEmpty ? 0 : durations.reduce(0, +) / durations.count
            
            // Calculate planned workouts based on program duration
            let weeks = program.durationWeeks
            programStats.plannedWorkouts = weeks * 5 // Assume 5 workout days per week
            
            // Fetch sets during program for volume calculation
            struct SetRow: Decodable {
                let weight_kg: Double
                let reps: Int
                let is_pr: Bool?
                let exercise_name: String
                let created_at: String?
            }
            
            let sets: [SetRow] = try await supabase
                .from("workout_sets")
                .select("weight_kg, reps, is_pr, exercise_name, created_at")
                .gte("created_at", value: startDateStr)
                .execute()
                .value
            
            programStats.totalVolume = sets.reduce(0) { $0 + ($1.weight_kg * Double($1.reps)) }
            programStats.prsHit = sets.filter { $0.is_pr == true }.count
            
            // Group sets by exercise for progress tracking
            let isoFormatter = ISO8601DateFormatter()
            var exerciseData: [String: [(date: Date, weight: Double)]] = [:]
            
            for set in sets {
                guard let dateStr = set.created_at,
                      let date = isoFormatter.date(from: dateStr) else { continue }
                
                if exerciseData[set.exercise_name] == nil {
                    exerciseData[set.exercise_name] = []
                }
                exerciseData[set.exercise_name]?.append((date: date, weight: set.weight_kg))
            }
            
            // Calculate exercise progress
            exerciseProgressData = exerciseData.keys.compactMap { name -> ExerciseProgressDuringProgram? in
                guard let data = exerciseData[name], data.count >= 2 else { return nil }
                
                let sorted = data.sorted { $0.date < $1.date }
                let firstWeek = sorted.prefix(7).map { $0.weight }.max() ?? 0
                let lastWeek = sorted.suffix(7).map { $0.weight }.max() ?? 0
                
                let progress = firstWeek > 0 ? ((lastWeek - firstWeek) / firstWeek) * 100 : 0
                
                let dataPoints = Dictionary(grouping: sorted) { 
                    Calendar.current.startOfDay(for: $0.date)
                }.map { (date, entries) -> ExerciseDataPoint in
                    ExerciseDataPoint(date: date, weight: entries.map { $0.weight }.max() ?? 0)
                }.sorted { $0.date < $1.date }
                
                return ExerciseProgressDuringProgram(
                    name: name,
                    startWeight: firstWeek,
                    currentWeight: lastWeek,
                    progressPercent: progress,
                    dataPoints: dataPoints
                )
            }
            .filter { $0.progressPercent != 0 }
            .sorted { abs($0.progressPercent) > abs($1.progressPercent) }
            .prefix(5)
            .map { $0 }
            
            // Calculate weekly volume
            let calendar = Calendar.current
            var volumeByWeek: [Int: Double] = [:]
            let programStartWeek = calendar.component(.weekOfYear, from: program.startDate)
            
            for set in sets {
                guard let dateStr = set.created_at,
                      let date = isoFormatter.date(from: dateStr) else { continue }
                let weekOfYear = calendar.component(.weekOfYear, from: date)
                let weekNumber = weekOfYear - programStartWeek + 1
                
                let volume = set.weight_kg * Double(set.reps)
                volumeByWeek[weekNumber, default: 0] += volume
            }
            
            weeklyVolumeData = volumeByWeek.keys.sorted().map { week in
                WeeklyVolumePoint(weekNumber: week, volume: volumeByWeek[week] ?? 0)
            }
            
        } catch {
            print("❌ Error fetching program stats: \(error)")
        }
    }
    
    func fetchAllTimeStats() async {
        guard let session = try? await supabase.auth.session else { return }
        let userId = session.user.id.uuidString
        
        do {
            // Total workouts
            struct WorkoutCountRow: Decodable {
                let started_at: String
            }
            
            let workouts: [WorkoutCountRow] = try await supabase
                .from("workouts")
                .select("started_at")
                .eq("user_id", value: userId)
                .not("ended_at", operator: .is, value: "null")
                .execute()
                .value
            
            allTimeStats.totalWorkouts = workouts.count
            
            // Calculate active days and streak
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            let isoFormatter = ISO8601DateFormatter()
            
            let workoutDates = Set(workouts.compactMap { 
                isoFormatter.date(from: $0.started_at).map { formatter.string(from: $0) }
            })
            allTimeStats.activeDays = workoutDates.count
            
            // Calculate longest streak
            let sortedDates = workoutDates.sorted()
            var maxStreak = 0
            var currentStreak = 1
            
            for i in 1..<sortedDates.count {
                guard let prev = formatter.date(from: sortedDates[i-1]),
                      let curr = formatter.date(from: sortedDates[i]) else { continue }
                
                let dayDiff = Calendar.current.dateComponents([.day], from: prev, to: curr).day ?? 0
                if dayDiff == 1 {
                    currentStreak += 1
                } else {
                    maxStreak = max(maxStreak, currentStreak)
                    currentStreak = 1
                }
            }
            allTimeStats.longestStreak = max(maxStreak, currentStreak)
            
            // Total volume and PRs
            struct SetStatsRow: Decodable {
                let weight_kg: Double
                let reps: Int
                let is_pr: Bool?
                let exercise_name: String
            }
            
            let sets: [SetStatsRow] = try await supabase
                .from("workout_sets")
                .select("weight_kg, reps, is_pr, exercise_name")
                .execute()
                .value
            
            allTimeStats.totalVolume = sets.reduce(0) { $0 + ($1.weight_kg * Double($1.reps)) }
            allTimeStats.totalPRs = sets.filter { $0.is_pr == true }.count
            
            // Most trained muscle (by exercise count)
            var exerciseCounts: [String: Int] = [:]
            for set in sets {
                exerciseCounts[set.exercise_name, default: 0] += 1
            }
            
            if let topExercise = exerciseCounts.max(by: { $0.value < $1.value }) {
                allTimeStats.mostTrainedMuscle = topExercise.key
            }
            
        } catch {
            print("❌ Error fetching all-time stats: \(error)")
        }
    }
}

#Preview {
    ProgramStatsView()
}

