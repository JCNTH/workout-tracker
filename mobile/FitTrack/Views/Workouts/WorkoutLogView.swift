import SwiftUI

struct WorkoutLogView: View {
    var splitDay: String?
    var exercises: [String]?
    
    @StateObject private var viewModel = WorkoutLogViewModel()
    @Environment(\.dismiss) var dismiss
    @State private var currentExerciseIndex = 0
    
    private var exerciseList: [String] {
        exercises ?? viewModel.todayExercises
    }
    
    private var workoutName: String {
        splitDay ?? viewModel.todayWorkoutName ?? "Workout"
    }
    
    var body: some View {
        VStack(spacing: 0) {
            // Header with timer and progress
            WorkoutHeader(
                workoutName: workoutName,
                elapsedTime: viewModel.elapsedTime,
                totalSets: viewModel.totalSets,
                progress: Double(viewModel.completedExercises) / max(Double(exerciseList.count), 1),
                onFinish: {
                    Task {
                        await viewModel.finishWorkout()
                        dismiss()
                    }
                }
            )
            
            if exerciseList.isEmpty {
                ContentUnavailableView(
                    "No Exercises",
                    systemImage: "dumbbell",
                    description: Text("Set up a program to start logging workouts")
                )
            } else {
                // Exercise tabs
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(Array(exerciseList.enumerated()), id: \.offset) { index, exercise in
                            ExerciseTab(
                                name: exercise,
                                setCount: viewModel.setsFor(exercise).count,
                                isSelected: index == currentExerciseIndex
                            ) {
                                withAnimation { currentExerciseIndex = index }
                            }
                        }
                    }
                    .padding(.horizontal)
                }
                .padding(.vertical, 8)
                
                // Current exercise card
                TabView(selection: $currentExerciseIndex) {
                    ForEach(Array(exerciseList.enumerated()), id: \.offset) { index, exercise in
                        ScrollView {
                            ExerciseLogCard(
                                exerciseName: exercise,
                                sets: viewModel.setsFor(exercise),
                                lastWorkoutData: viewModel.historyFor(exercise),
                                onAddSet: { weight, reps, isWarmup in
                                    Task {
                                        await viewModel.addSet(exercise: exercise, weight: weight, reps: reps, isWarmup: isWarmup)
                                    }
                                },
                                onRemoveSet: { setId in
                                    viewModel.removeSet(id: setId)
                                }
                            )
                            .padding()
                        }
                        .tag(index)
                    }
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                
                // Navigation buttons
                HStack(spacing: 16) {
                    Button {
                        withAnimation { currentExerciseIndex = max(0, currentExerciseIndex - 1) }
                    } label: {
                        HStack {
                            Image(systemName: "chevron.left")
                            Text("Previous")
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(Color(.systemGray6))
                        .cornerRadius(10)
                    }
                    .disabled(currentExerciseIndex == 0)
                    .opacity(currentExerciseIndex == 0 ? 0.5 : 1)
                    
                    Button {
                        withAnimation { currentExerciseIndex = min(exerciseList.count - 1, currentExerciseIndex + 1) }
                    } label: {
                        HStack {
                            Text("Next")
                            Image(systemName: "chevron.right")
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(Color(.systemGray6))
                        .cornerRadius(10)
                    }
                    .disabled(currentExerciseIndex >= exerciseList.count - 1)
                    .opacity(currentExerciseIndex >= exerciseList.count - 1 ? 0.5 : 1)
                }
                .padding()
            }
        }
        .navigationBarHidden(true)
        .task {
            await viewModel.startWorkout(name: workoutName, exercises: exerciseList)
        }
    }
    
    init(splitDay: String? = nil, exercises: [String]? = nil) {
        self.splitDay = splitDay
        self.exercises = exercises
    }
}

// MARK: - Workout Header
struct WorkoutHeader: View {
    let workoutName: String
    let elapsedTime: Int
    let totalSets: Int
    let progress: Double
    let onFinish: () -> Void
    
    var body: some View {
        VStack(spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(workoutName)
                        .font(.title2)
                        .fontWeight(.bold)
                    
                    HStack(spacing: 16) {
                        Label(formatTime(elapsedTime), systemImage: "timer")
                        Label("\(totalSets) sets", systemImage: "number")
                    }
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                }
                
                Spacer()
                
                Button(action: onFinish) {
                    HStack {
                        Image(systemName: "checkmark")
                        Text("Finish")
                    }
                    .font(.subheadline)
                    .fontWeight(.semibold)
                    .foregroundStyle(.white)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                    .background(Color.pulseGreen)
                    .cornerRadius(20)
                }
            }
            
            // Progress bar
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    RoundedRectangle(cornerRadius: 4)
                        .fill(Color(.systemGray5))
                        .frame(height: 6)
                    
                    RoundedRectangle(cornerRadius: 4)
                        .fill(Color.pulseGreen)
                        .frame(width: geo.size.width * progress, height: 6)
                }
            }
            .frame(height: 6)
        }
        .padding()
        .background(.ultraThinMaterial)
    }
    
    private func formatTime(_ seconds: Int) -> String {
        let mins = seconds / 60
        let secs = seconds % 60
        return String(format: "%d:%02d", mins, secs)
    }
}

// MARK: - Exercise Tab
struct ExerciseTab: View {
    let name: String
    let setCount: Int
    let isSelected: Bool
    let action: () -> Void
    
    @State private var isPressed = false
    
    var body: some View {
        Button(action: {
            withAnimation(.spring(response: 0.4, dampingFraction: 0.7)) {
                action()
            }
            HapticManager.shared.impact(style: .light)
        }) {
            HStack(spacing: 4) {
                Text(name)
                    .font(.subheadline)
                    .fontWeight(isSelected ? .semibold : .regular)
                
                if setCount > 0 {
                    Text("(\(setCount))")
                        .font(.caption)
                        .foregroundStyle(isSelected ? .white : .secondary)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(isSelected ? Color.pulseGreen : Color(.systemGray6))
            .foregroundStyle(isSelected ? .white : .primary)
            .cornerRadius(20)
            .scaleEffect(isSelected ? 1.05 : (isPressed ? 0.95 : 1.0))
            .shadow(color: isSelected ? Color.pulseGreen.opacity(0.3) : Color.clear, radius: 4)
        }
        .simultaneousGesture(
            DragGesture(minimumDistance: 0)
                .onChanged { _ in
                    withAnimation(.easeInOut(duration: 0.1)) {
                        isPressed = true
                    }
                }
                .onEnded { _ in
                    withAnimation(.easeInOut(duration: 0.1)) {
                        isPressed = false
                    }
                }
        )
    }
}

// MARK: - Exercise Log Card
struct ExerciseLogCard: View {
    let exerciseName: String
    let sets: [WorkoutSetLocal]
    let lastWorkoutData: WorkoutHistoryData?
    let onAddSet: (Double, Int, Bool) -> Void
    let onRemoveSet: (String) -> Void
    
    @State private var weight = ""
    @State private var reps = ""
    @State private var isWarmup = false
    @State private var buttonScale: CGFloat = 1.0
    @State private var plusRotation: Double = 0
    @FocusState private var repsFocused: Bool
    
    private var currentSetNum: Int {
        sets.filter { !$0.isWarmup }.count
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            // Exercise header with Copy Last button
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(exerciseName)
                        .font(.title3)
                        .fontWeight(.semibold)
                    
                    Text("\(sets.filter { !$0.isWarmup }.count) working sets")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                
                Spacer()
                
                // Copy Last Button
                if let lastData = lastWorkoutData {
                    Button {
                        weight = String(format: "%.1f", lastData.weight)
                        reps = "\(lastData.reps)"
                        HapticManager.shared.impact(style: .light)
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "doc.on.doc")
                                .font(.caption)
                            Text("\(String(format: "%.0f", lastData.weight))×\(lastData.reps)")
                                .font(.caption)
                                .fontWeight(.medium)
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(Color.pulseGreen.opacity(0.1))
                        .foregroundStyle(Color.pulseGreen)
                        .cornerRadius(8)
                    }
                }
            }
            
            // Previous session reference
            if let lastData = lastWorkoutData {
                HStack(spacing: 6) {
                    Image(systemName: "clock.arrow.circlepath")
                        .font(.caption2)
                    Text("Last: \(String(format: "%.1f", lastData.weight)) kg × \(lastData.reps) reps")
                        .font(.caption)
                }
                .foregroundStyle(.secondary)
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(Color(.systemGray6))
                .cornerRadius(8)
            }
            
            // Logged sets
            if !sets.isEmpty {
                VStack(spacing: 8) {
                    ForEach(sets) { set in
                        HStack {
                            Text(set.isWarmup ? "W" : "Set \(set.setNumber)")
                                .font(.subheadline)
                                .fontWeight(.medium)
                                .frame(width: 50, alignment: .leading)
                                .foregroundStyle(set.isWarmup ? .orange : .secondary)
                            
                            Text("\(String(format: "%.1f", set.weight)) kg")
                                .font(.body)
                                .fontWeight(.semibold)
                            
                            Text("×")
                                .foregroundStyle(.secondary)
                            
                            Text("\(set.reps)")
                                .font(.body)
                                .fontWeight(.medium)
                            
                            Spacer()
                            
                            Button {
                                onRemoveSet(set.id)
                            } label: {
                                Image(systemName: "xmark.circle.fill")
                                    .foregroundStyle(.secondary.opacity(0.5))
                            }
                        }
                        .padding(.vertical, 10)
                        .padding(.horizontal, 12)
                        .background(set.isWarmup ? Color.orange.opacity(0.08) : Color.pulseGreen.opacity(0.05))
                        .cornerRadius(10)
                    }
                }
            }
            
            Divider()
            
            // Add set controls with +/- adjusters
            VStack(spacing: 12) {
                HStack(spacing: 8) {
                    // Weight input with adjusters
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Weight (kg)")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        
                        HStack(spacing: 4) {
                            Button {
                                let current = Double(weight) ?? 0
                                weight = String(format: "%.1f", max(0, current - 2.5))
                                HapticManager.shared.impact(style: .light)
                            } label: {
                                Text("−")
                                    .font(.title2)
                                    .fontWeight(.bold)
                                    .frame(width: 44, height: 50)
                                    .background(Color(.systemGray5))
                                    .cornerRadius(10)
                            }
                            .foregroundStyle(.primary)
                            
                            TextField("0", text: $weight)
                                .keyboardType(.decimalPad)
                                .font(.title2)
                                .fontWeight(.semibold)
                                .multilineTextAlignment(.center)
                                .frame(height: 50)
                                .background(Color(.systemGray6))
                                .cornerRadius(10)
                            
                            Button {
                                let current = Double(weight) ?? 0
                                weight = String(format: "%.1f", current + 2.5)
                                HapticManager.shared.impact(style: .light)
                            } label: {
                                Text("+")
                                    .font(.title2)
                                    .fontWeight(.bold)
                                    .frame(width: 44, height: 50)
                                    .background(Color(.systemGray5))
                                    .cornerRadius(10)
                            }
                            .foregroundStyle(.primary)
                        }
                    }
                    
                    Text("×")
                        .font(.title2)
                        .foregroundStyle(.secondary)
                        .padding(.top, 20)
                    
                    // Reps input with adjusters
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Reps")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        
                        HStack(spacing: 4) {
                            Button {
                                let current = Int(reps) ?? 0
                                reps = "\(max(0, current - 1))"
                                HapticManager.shared.impact(style: .light)
                            } label: {
                                Text("−")
                                    .font(.title2)
                                    .fontWeight(.bold)
                                    .frame(width: 40, height: 50)
                                    .background(Color(.systemGray5))
                                    .cornerRadius(10)
                            }
                            .foregroundStyle(.primary)
                            
                            TextField("0", text: $reps)
                                .keyboardType(.numberPad)
                                .font(.title2)
                                .fontWeight(.semibold)
                                .multilineTextAlignment(.center)
                                .frame(height: 50)
                                .background(Color(.systemGray6))
                                .cornerRadius(10)
                                .focused($repsFocused)
                            
                            Button {
                                let current = Int(reps) ?? 0
                                reps = "\(current + 1)"
                                HapticManager.shared.impact(style: .light)
                            } label: {
                                Text("+")
                                    .font(.title2)
                                    .fontWeight(.bold)
                                    .frame(width: 40, height: 50)
                                    .background(Color(.systemGray5))
                                    .cornerRadius(10)
                            }
                            .foregroundStyle(.primary)
                        }
                    }
                }
                
                // Quick reps buttons
                HStack(spacing: 6) {
                    ForEach([5, 8, 10, 12, 15], id: \.self) { rep in
                        Button {
                            reps = "\(rep)"
                            HapticManager.shared.impact(style: .light)
                        } label: {
                            Text("\(rep)")
                                .font(.subheadline)
                                .fontWeight(.medium)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 10)
                                .background(reps == "\(rep)" ? Color.pulseGreen.opacity(0.2) : Color(.systemGray6))
                                .foregroundStyle(reps == "\(rep)" ? Color.pulseGreen : .primary)
                                .cornerRadius(8)
                        }
                    }
                }
                
                HStack(spacing: 12) {
                    Button {
                        isWarmup.toggle()
                        HapticManager.shared.impact(style: .light)
                    } label: {
                        HStack {
                            Image(systemName: isWarmup ? "checkmark.circle.fill" : "circle")
                            Text("Warmup")
                        }
                        .font(.subheadline)
                        .foregroundStyle(isWarmup ? .orange : .secondary)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 12)
                        .background(isWarmup ? Color.orange.opacity(0.15) : Color(.systemGray6))
                        .cornerRadius(10)
                    }
                    
                    Button {
                        if let w = Double(weight), let r = Int(reps), w > 0, r > 0 {
                            // Celebration animation
                            withAnimation(.spring(response: 0.3, dampingFraction: 0.6)) {
                                buttonScale = 1.1
                                plusRotation = 180
                            }
                            
                            HapticManager.shared.impact(style: .medium)
                            
                            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
                                withAnimation(.spring(response: 0.4, dampingFraction: 0.7)) {
                                    buttonScale = 1.0
                                    plusRotation = 0
                                }
                                onAddSet(w, r, isWarmup)
                                reps = ""
                                isWarmup = false
                                repsFocused = true
                            }
                        }
                    } label: {
                        HStack {
                            Image(systemName: "plus")
                                .rotationEffect(.degrees(plusRotation))
                            Text("Log Set")
                        }
                        .font(.headline)
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(
                            (Double(weight) ?? 0) > 0 && (Int(reps) ?? 0) > 0
                            ? Color.pulseGreen
                            : Color.gray
                        )
                        .cornerRadius(12)
                        .scaleEffect(buttonScale)
                        .shadow(color: Color.pulseGreen.opacity(buttonScale > 1 ? 0.4 : 0), radius: 8)
                    }
                    .disabled((Double(weight) ?? 0) <= 0 || (Int(reps) ?? 0) <= 0)
                }
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.05), radius: 10, y: 5)
        .onAppear {
            // Pre-fill with last workout weight
            if let lastData = lastWorkoutData, weight.isEmpty {
                weight = String(format: "%.1f", lastData.weight)
            }
        }
    }
}

// MARK: - Models
struct WorkoutSetLocal: Identifiable {
    let id: String
    let setNumber: Int
    let weight: Double
    let reps: Int
    let isWarmup: Bool
}

struct WorkoutHistoryData {
    let weight: Double
    let reps: Int
}

// MARK: - ViewModel
@MainActor
class WorkoutLogViewModel: ObservableObject {
    @Published var workoutId: String?
    @Published var sets: [String: [WorkoutSetLocal]] = [:]
    @Published var history: [String: WorkoutHistoryData] = [:]
    @Published var isLoading = false
    @Published var elapsedTime = 0
    @Published var todayWorkoutName: String?
    @Published var todayExercises: [String] = []
    
    private var timer: Timer?
    private var startTime: Date?
    
    var totalSets: Int {
        sets.values.flatMap { $0 }.filter { !$0.isWarmup }.count
    }
    
    var completedExercises: Int {
        sets.filter { !$0.value.isEmpty }.count
    }
    
    func startWorkout(name: String, exercises: [String]) async {
        guard let session = try? await supabase.auth.session else { return }
        
        // Start timer
        startTime = Date()
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            guard let self = self, let start = self.startTime else { return }
            Task { @MainActor in
                self.elapsedTime = Int(Date().timeIntervalSince(start))
            }
        }
        
        do {
            struct WorkoutInsert: Encodable {
                let user_id: String
                let name: String
                let started_at: String
            }
            
            let response: Workout = try await supabase
                .from("workouts")
                .insert(WorkoutInsert(
                    user_id: session.user.id.uuidString,
                    name: name,
                    started_at: ISO8601DateFormatter().string(from: Date())
                ))
                .select()
                .single()
                .execute()
                .value
            
            workoutId = response.id
            
            // Initialize empty sets for each exercise
            for exercise in exercises {
                sets[exercise] = []
            }
            
            // Load exercise history
            await loadHistory(exercises: exercises)
            
        } catch {
            print("❌ Error starting workout: \(error)")
        }
    }
    
    private func loadHistory(exercises: [String]) async {
        for exercise in exercises {
            do {
                struct ExerciseRow: Decodable { let id: String }
                struct SetRow: Decodable {
                    let weight_kg: Double
                    let reps: Int
                }
                
                let exerciseRows: [ExerciseRow] = try await supabase
                    .from("exercises")
                    .select("id")
                    .ilike("name", pattern: "%\(exercise)%")
                    .limit(1)
                    .execute()
                    .value
                
                if let exerciseId = exerciseRows.first?.id {
                    let setRows: [SetRow] = try await supabase
                        .from("workout_sets")
                        .select("weight_kg, reps")
                        .eq("exercise_id", value: exerciseId)
                        .order("created_at", ascending: false)
                        .limit(1)
                        .execute()
                        .value
                    
                    if let lastSet = setRows.first {
                        history[exercise] = WorkoutHistoryData(weight: lastSet.weight_kg, reps: lastSet.reps)
                    }
                }
            } catch {
                print("❌ Error loading history for \(exercise): \(error)")
            }
        }
    }
    
    func setsFor(_ exercise: String) -> [WorkoutSetLocal] {
        sets[exercise] ?? []
    }
    
    func historyFor(_ exercise: String) -> WorkoutHistoryData? {
        history[exercise]
    }
    
    func addSet(exercise: String, weight: Double, reps: Int, isWarmup: Bool) async {
        guard let workoutId = workoutId else { return }
        
        let workingSets = sets[exercise]?.filter { !$0.isWarmup }.count ?? 0
        let setNumber = workingSets + 1
        let localId = UUID().uuidString
        
        // Add locally first
        let localSet = WorkoutSetLocal(id: localId, setNumber: isWarmup ? 0 : setNumber, weight: weight, reps: reps, isWarmup: isWarmup)
        if sets[exercise] == nil {
            sets[exercise] = []
        }
        sets[exercise]?.append(localSet)
        
        do {
            struct ExerciseRow: Decodable { let id: String }
            
            let exercises: [ExerciseRow] = try await supabase
                .from("exercises")
                .select("id")
                .ilike("name", pattern: "%\(exercise)%")
                .limit(1)
                .execute()
                .value
            
            let exerciseId = exercises.first?.id ?? UUID().uuidString
            
            struct SetInsert: Encodable {
                let workout_id: String
                let exercise_id: String
                let exercise_name: String
                let set_number: Int
                let weight_kg: Double
                let reps: Int
                let is_warmup: Bool
            }
            
            try await supabase
                .from("workout_sets")
                .insert(SetInsert(
                    workout_id: workoutId,
                    exercise_id: exerciseId,
                    exercise_name: exercise,
                    set_number: setNumber,
                    weight_kg: weight,
                    reps: reps,
                    is_warmup: isWarmup
                ))
                .execute()
            
            // Check for PR (only for non-warmup sets)
            if !isWarmup {
                await checkForPR(exerciseId: exerciseId, exerciseName: exercise, weight: weight, reps: reps)
            }
            
        } catch {
            print("❌ Error adding set: \(error)")
        }
    }
    
    private func checkForPR(exerciseId: String, exerciseName: String, weight: Double, reps: Int) async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            let existingPRs: [PersonalRecord] = try await supabase
                .from("personal_records")
                .select()
                .eq("user_id", value: session.user.id.uuidString)
                .eq("exercise_id", value: exerciseId)
                .execute()
                .value
            
            let isNewPR: Bool
            if let existing = existingPRs.first {
                isNewPR = weight > existing.weightKg || (weight == existing.weightKg && reps > existing.reps)
            } else {
                isNewPR = true
            }
            
            if isNewPR {
                struct PRUpsert: Encodable {
                    let user_id: String
                    let exercise_id: String
                    let weight_kg: Double
                    let reps: Int
                    let date: String
                }
                
                try await supabase
                    .from("personal_records")
                    .upsert(PRUpsert(
                        user_id: session.user.id.uuidString,
                        exercise_id: exerciseId,
                        weight_kg: weight,
                        reps: reps,
                        date: Date().ISO8601Format()
                    ))
                    .execute()
                
                print("🏆 New PR: \(exerciseName) - \(weight)kg × \(reps)")
                HapticManager.shared.notification(type: .success)
            }
        } catch {
            print("❌ Error checking PR: \(error)")
        }
    }
    
    func removeSet(id: String) {
        for (exercise, exerciseSets) in sets {
            sets[exercise] = exerciseSets.filter { $0.id != id }
        }
        HapticManager.shared.impact(style: .light)
    }
    
    func finishWorkout() async {
        guard let workoutId = workoutId else { return }
        
        timer?.invalidate()
        timer = nil
        
        let durationMinutes = elapsedTime / 60
        
        do {
            struct WorkoutUpdate: Encodable {
                let ended_at: String
                let duration_minutes: Int
            }
            
            try await supabase
                .from("workouts")
                .update(WorkoutUpdate(
                    ended_at: ISO8601DateFormatter().string(from: Date()),
                    duration_minutes: durationMinutes
                ))
                .eq("id", value: workoutId)
                .execute()
            
            HapticManager.shared.notification(type: .success)
        } catch {
            print("❌ Error finishing workout: \(error)")
        }
    }
    
    deinit {
        timer?.invalidate()
    }
}

#Preview {
    NavigationStack {
        WorkoutLogView(
            splitDay: "Push Day",
            exercises: ["Bench Press", "Incline DB Press", "Shoulder Press"]
        )
    }
}
