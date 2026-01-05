import SwiftUI

struct HistoryView: View {
    @StateObject private var viewModel = HistoryViewModel()
    @State private var selectedWorkout: WorkoutHistory?
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    // Stats Summary Cards
                    StatsSummarySection(stats: viewModel.stats)
                    
                    // Recent Workouts
                    VStack(alignment: .leading, spacing: 12) {
                        Text("Recent Workouts")
                            .font(.headline)
                            .padding(.horizontal)
                        
                        if viewModel.isLoading {
                            ProgressView()
                                .frame(maxWidth: .infinity, minHeight: 200)
                        } else if viewModel.workouts.isEmpty {
                            ContentUnavailableView(
                                "No Workouts Yet",
                                systemImage: "dumbbell",
                                description: Text("Your completed workouts will appear here")
                            )
                            .frame(minHeight: 200)
                        } else {
                            LazyVStack(spacing: 12) {
                                ForEach(viewModel.workouts) { workout in
                                    WorkoutHistoryCard(workout: workout)
                                        .onTapGesture {
                                            selectedWorkout = workout
                                        }
                                        .padding(.horizontal)
                                }
                            }
                        }
                    }
                }
                .padding(.vertical)
            }
            .navigationTitle("History")
            .refreshable {
                await viewModel.fetchData()
            }
            .sheet(item: $selectedWorkout) { workout in
                WorkoutDetailView(workout: workout)
            }
        }
        .task {
            await viewModel.fetchData()
        }
    }
}

// MARK: - Stats Summary Section
struct StatsSummarySection: View {
    let stats: HistoryStats
    
    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 12) {
                StatCard(
                    title: "This Week",
                    value: "\(stats.workoutsThisWeek)",
                    subtitle: "workouts",
                    icon: "flame.fill",
                    color: .orange
                )
                
                StatCard(
                    title: "This Month",
                    value: "\(stats.workoutsThisMonth)",
                    subtitle: "workouts",
                    icon: "calendar",
                    color: .blue
                )
            }
            
            HStack(spacing: 12) {
                StatCard(
                    title: "Total Volume",
                    value: formatVolume(stats.totalVolumeKg),
                    subtitle: "this week",
                    icon: "scalemass.fill",
                    color: .pulseGreen
                )
                
                StatCard(
                    title: "Personal Records",
                    value: "\(stats.prsThisMonth)",
                    subtitle: "this month",
                    icon: "trophy.fill",
                    color: .yellow
                )
            }
        }
        .padding(.horizontal)
    }
    
    private func formatVolume(_ kg: Double) -> String {
        if kg >= 1000 {
            return String(format: "%.1fk kg", kg / 1000)
        }
        return String(format: "%.0f kg", kg)
    }
}

struct StatCard: View {
    let title: String
    let value: String
    let subtitle: String
    let icon: String
    let color: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: icon)
                    .foregroundStyle(color)
                Text(title)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            
            Text(value)
                .font(.title2)
                .fontWeight(.bold)
            
            Text(subtitle)
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(12)
    }
}

// MARK: - Workout History Card
struct WorkoutHistoryCard: View {
    let workout: WorkoutHistory
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(workout.name ?? "Workout")
                        .font(.headline)
                    
                    Text(formatDate(workout.startedAt))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                
                Spacer()
                
                if workout.hasPR {
                    Image(systemName: "trophy.fill")
                        .foregroundStyle(.yellow)
                        .font(.caption)
                }
                
                Image(systemName: "chevron.right")
                    .foregroundStyle(.secondary)
                    .font(.caption)
            }
            
            Divider()
            
            HStack(spacing: 16) {
                StatPill(icon: "clock", value: "\(workout.durationMinutes ?? 0) min")
                StatPill(icon: "number", value: "\(workout.totalSets) sets")
                StatPill(icon: "scalemass", value: formatVolume(workout.totalVolumeKg))
            }
            
            // Exercise preview
            if !workout.exercises.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(workout.exercises.prefix(4), id: \.self) { exercise in
                            Text(exercise)
                                .font(.caption2)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(Color.pulseGreen.opacity(0.1))
                                .foregroundStyle(Color.pulseGreen)
                                .cornerRadius(6)
                        }
                        if workout.exercises.count > 4 {
                            Text("+\(workout.exercises.count - 4)")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                        }
                    }
                }
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(12)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
    }
    
    private func formatDate(_ dateStr: String?) -> String {
        guard let dateStr = dateStr else { return "" }
        let isoFormatter = ISO8601DateFormatter()
        guard let date = isoFormatter.date(from: dateStr) else { return dateStr }
        
        let formatter = DateFormatter()
        formatter.dateFormat = "EEEE, MMM d 'at' h:mm a"
        return formatter.string(from: date)
    }
    
    private func formatVolume(_ kg: Double) -> String {
        if kg >= 1000 {
            return String(format: "%.1fk", kg / 1000)
        }
        return String(format: "%.0f kg", kg)
    }
}

struct StatPill: View {
    let icon: String
    let value: String
    
    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: icon)
                .font(.caption2)
            Text(value)
                .font(.caption)
        }
        .foregroundStyle(.secondary)
    }
}

// MARK: - Workout Detail View
struct WorkoutDetailView: View {
    let workout: WorkoutHistory
    @Environment(\.dismiss) var dismiss
    @StateObject private var viewModel = WorkoutDetailViewModel()
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    // Header stats
                    HStack(spacing: 16) {
                        DetailStatCard(title: "Duration", value: "\(workout.durationMinutes ?? 0)", unit: "min", icon: "clock.fill")
                        DetailStatCard(title: "Volume", value: formatVolume(workout.totalVolumeKg), unit: "", icon: "scalemass.fill")
                        DetailStatCard(title: "Sets", value: "\(workout.totalSets)", unit: "total", icon: "number.circle.fill")
                    }
                    .padding(.horizontal)
                    
                    Divider()
                    
                    // Exercises
                    VStack(alignment: .leading, spacing: 16) {
                        Text("Exercises")
                            .font(.headline)
                            .padding(.horizontal)
                        
                        if viewModel.isLoading {
                            ProgressView()
                                .frame(maxWidth: .infinity)
                        } else {
                            ForEach(viewModel.exerciseSets.keys.sorted(), id: \.self) { exerciseName in
                                ExerciseDetailCard(
                                    exerciseName: exerciseName,
                                    sets: viewModel.exerciseSets[exerciseName] ?? []
                                )
                                .padding(.horizontal)
                            }
                        }
                    }
                }
                .padding(.vertical)
            }
            .navigationTitle(workout.name ?? "Workout")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
        .task {
            await viewModel.fetchSets(workoutId: workout.id)
        }
    }
    
    private func formatVolume(_ kg: Double) -> String {
        if kg >= 1000 {
            return String(format: "%.1fk kg", kg / 1000)
        }
        return String(format: "%.0f kg", kg)
    }
}

struct DetailStatCard: View {
    let title: String
    let value: String
    let unit: String
    let icon: String
    
    var body: some View {
        VStack(spacing: 4) {
            Image(systemName: icon)
                .foregroundStyle(Color.pulseGreen)
            Text(value)
                .font(.title3)
                .fontWeight(.bold)
            Text(unit.isEmpty ? title : unit)
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(12)
    }
}

struct ExerciseDetailCard: View {
    let exerciseName: String
    let sets: [SetDetail]
    
    var totalVolume: Double {
        sets.reduce(0) { $0 + ($1.weightKg * Double($1.reps)) }
    }
    
    var maxWeight: Double {
        sets.map { $0.weightKg }.max() ?? 0
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(exerciseName)
                    .font(.subheadline)
                    .fontWeight(.semibold)
                
                Spacer()
                
                Text("\(String(format: "%.0f", totalVolume)) kg total")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            
            // Sets table header
            HStack {
                Text("Set")
                    .frame(width: 40, alignment: .leading)
                Text("Weight")
                    .frame(maxWidth: .infinity, alignment: .center)
                Text("Reps")
                    .frame(width: 50, alignment: .center)
                Text("Volume")
                    .frame(width: 70, alignment: .trailing)
            }
            .font(.caption2)
            .foregroundStyle(.secondary)
            
            Divider()
            
            // Sets
            ForEach(Array(sets.enumerated()), id: \.element.id) { index, set in
                HStack {
                    HStack(spacing: 4) {
                        if set.isWarmup {
                            Text("W")
                                .font(.caption2)
                                .foregroundStyle(.orange)
                        } else {
                            Text("\(index + 1)")
                        }
                        
                        if set.isPR {
                            Image(systemName: "trophy.fill")
                                .foregroundStyle(.yellow)
                                .font(.caption2)
                        }
                    }
                    .frame(width: 40, alignment: .leading)
                    
                    Text("\(String(format: "%.1f", set.weightKg)) kg")
                        .frame(maxWidth: .infinity, alignment: .center)
                    
                    Text("\(set.reps)")
                        .frame(width: 50, alignment: .center)
                    
                    Text("\(String(format: "%.0f", set.weightKg * Double(set.reps)))")
                        .frame(width: 70, alignment: .trailing)
                        .foregroundStyle(.secondary)
                }
                .font(.subheadline)
                .padding(.vertical, 4)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(12)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2)
    }
}

// MARK: - Models
struct WorkoutHistory: Identifiable, Decodable {
    let id: String
    let name: String?
    let startedAt: String?
    let endedAt: String?
    let durationMinutes: Int?
    var totalSets: Int = 0
    var totalVolumeKg: Double = 0
    var exercises: [String] = []
    var hasPR: Bool = false
    
    enum CodingKeys: String, CodingKey {
        case id, name
        case startedAt = "started_at"
        case endedAt = "ended_at"
        case durationMinutes = "duration_minutes"
    }
}

struct SetDetail: Identifiable, Decodable {
    let id: String
    let exerciseName: String
    let setNumber: Int
    let weightKg: Double
    let reps: Int
    let isWarmup: Bool
    let isPR: Bool
    
    enum CodingKeys: String, CodingKey {
        case id
        case exerciseName = "exercise_name"
        case setNumber = "set_number"
        case weightKg = "weight_kg"
        case reps
        case isWarmup = "is_warmup"
        case isPR = "is_pr"
    }
}

struct HistoryStats {
    var workoutsThisWeek: Int = 0
    var workoutsThisMonth: Int = 0
    var totalVolumeKg: Double = 0
    var prsThisMonth: Int = 0
}

// MARK: - View Models
@MainActor
class HistoryViewModel: ObservableObject {
    @Published var workouts: [WorkoutHistory] = []
    @Published var stats = HistoryStats()
    @Published var isLoading = false
    
    func fetchData() async {
        isLoading = true
        defer { isLoading = false }
        
        guard let session = try? await supabase.auth.session else { return }
        let userId = session.user.id.uuidString
        
        await fetchWorkouts(userId: userId)
        await fetchStats(userId: userId)
    }
    
    private func fetchWorkouts(userId: String) async {
        do {
            // Fetch workouts
            var workoutList: [WorkoutHistory] = try await supabase
                .from("workouts")
                .select("id, name, started_at, ended_at, duration_minutes")
                .eq("user_id", value: userId)
                .not("ended_at", operator: .is, value: "null")
                .order("started_at", ascending: false)
                .limit(20)
                .execute()
                .value
            
            // Fetch sets for each workout to calculate stats
            for i in 0..<workoutList.count {
                let workoutId = workoutList[i].id
                
                struct SetData: Decodable {
                    let exercise_name: String
                    let weight_kg: Double
                    let reps: Int
                    let is_pr: Bool?
                }
                
                let sets: [SetData] = try await supabase
                    .from("workout_sets")
                    .select("exercise_name, weight_kg, reps, is_pr")
                    .eq("workout_id", value: workoutId)
                    .execute()
                    .value
                
                workoutList[i].totalSets = sets.count
                workoutList[i].totalVolumeKg = sets.reduce(0) { $0 + ($1.weight_kg * Double($1.reps)) }
                workoutList[i].exercises = Array(Set(sets.map { $0.exercise_name }))
                workoutList[i].hasPR = sets.contains { $0.is_pr == true }
            }
            
            workouts = workoutList
            
        } catch {
            print("❌ Error fetching workouts: \(error)")
        }
    }
    
    private func fetchStats(userId: String) async {
        let calendar = Calendar.current
        let now = Date()
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        
        // Calculate week start (Monday)
        let weekday = calendar.component(.weekday, from: now)
        let mondayOffset = weekday == 1 ? -6 : 2 - weekday
        let weekStart = calendar.date(byAdding: .day, value: mondayOffset, to: now)!
        
        // Calculate month start
        let monthStart = calendar.date(from: calendar.dateComponents([.year, .month], from: now))!
        
        do {
            // Workouts this week
            struct CountResult: Decodable { let count: Int }
            
            let weekWorkouts: [WorkoutHistory] = try await supabase
                .from("workouts")
                .select("id, name, started_at, ended_at, duration_minutes")
                .eq("user_id", value: userId)
                .gte("started_at", value: formatter.string(from: weekStart))
                .not("ended_at", operator: .is, value: "null")
                .execute()
                .value
            
            stats.workoutsThisWeek = weekWorkouts.count
            
            // Calculate total volume this week
            var weekVolume: Double = 0
            for workout in weekWorkouts {
                struct SetData: Decodable { let weight_kg: Double; let reps: Int }
                let sets: [SetData] = try await supabase
                    .from("workout_sets")
                    .select("weight_kg, reps")
                    .eq("workout_id", value: workout.id)
                    .execute()
                    .value
                weekVolume += sets.reduce(0) { $0 + ($1.weight_kg * Double($1.reps)) }
            }
            stats.totalVolumeKg = weekVolume
            
            // Workouts this month
            let monthWorkouts: [WorkoutHistory] = try await supabase
                .from("workouts")
                .select("id, name, started_at, ended_at, duration_minutes")
                .eq("user_id", value: userId)
                .gte("started_at", value: formatter.string(from: monthStart))
                .not("ended_at", operator: .is, value: "null")
                .execute()
                .value
            
            stats.workoutsThisMonth = monthWorkouts.count
            
            // PRs this month
            struct PRData: Decodable { let id: String }
            let prs: [PRData] = try await supabase
                .from("personal_records")
                .select("id")
                .eq("user_id", value: userId)
                .gte("date", value: formatter.string(from: monthStart))
                .execute()
                .value
            
            stats.prsThisMonth = prs.count
            
        } catch {
            print("❌ Error fetching stats: \(error)")
        }
    }
}

@MainActor
class WorkoutDetailViewModel: ObservableObject {
    @Published var exerciseSets: [String: [SetDetail]] = [:]
    @Published var isLoading = false
    
    func fetchSets(workoutId: String) async {
        isLoading = true
        defer { isLoading = false }
        
        do {
            let sets: [SetDetail] = try await supabase
                .from("workout_sets")
                .select("id, exercise_name, set_number, weight_kg, reps, is_warmup, is_pr")
                .eq("workout_id", value: workoutId)
                .order("created_at", ascending: true)
                .execute()
                .value
            
            // Group by exercise name
            var grouped: [String: [SetDetail]] = [:]
            for set in sets {
                if grouped[set.exerciseName] == nil {
                    grouped[set.exerciseName] = []
                }
                grouped[set.exerciseName]?.append(set)
            }
            
            exerciseSets = grouped
            
        } catch {
            print("❌ Error fetching sets: \(error)")
        }
    }
}

#Preview {
    HistoryView()
}

