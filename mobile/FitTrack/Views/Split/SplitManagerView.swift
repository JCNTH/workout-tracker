import SwiftUI

struct SplitManagerView: View {
    @StateObject private var viewModel = SplitViewModel()
    @State private var showCreateSplit = false
    @State private var showPresets = false
    @State private var selectedTab = 0
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                // Tab picker
                Picker("", selection: $selectedTab) {
                    Text("My Programs").tag(0)
                    Text("Presets").tag(1)
                }
                .pickerStyle(.segmented)
                .padding()
                
                if selectedTab == 0 {
                    // My Programs
                    if viewModel.splits.isEmpty {
                        ContentUnavailableView(
                            "No Programs",
                            systemImage: "list.bullet.rectangle",
                            description: Text("Create a workout program or choose a preset template")
                        )
                        .frame(maxHeight: .infinity)
                    } else {
                        ScrollView {
                            LazyVStack(spacing: 12) {
                                // Active split highlight
                                if let activeSplit = viewModel.splits.first(where: { $0.isActive }) {
                                    ActiveSplitCard(split: activeSplit, viewModel: viewModel)
                                        .padding(.horizontal)
                                }
                                
                                // Other splits
                                ForEach(viewModel.splits.filter { !$0.isActive }) { split in
                                    SplitCard(split: split, viewModel: viewModel)
                                        .padding(.horizontal)
                                }
                            }
                            .padding(.vertical)
                        }
                    }
                } else {
                    // Preset Templates
                    ScrollView {
                        LazyVStack(spacing: 12) {
                            ForEach(viewModel.presetSplits) { preset in
                                PresetCard(preset: preset) {
                                    Task {
                                        await viewModel.copyPreset(preset)
                                        HapticManager.shared.notification(type: .success)
                                        selectedTab = 0
                                    }
                                }
                                .padding(.horizontal)
                            }
                        }
                        .padding(.vertical)
                    }
                }
            }
            .navigationTitle("Programs")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button {
                        showCreateSplit = true
                    } label: {
                        Image(systemName: "plus")
                    }
                }
            }
            .sheet(isPresented: $showCreateSplit) {
                CreateSplitView(viewModel: viewModel)
                    .presentationBackground(Color(.systemBackground))
            }
        }
        .task {
            await viewModel.fetchSplits()
            await viewModel.fetchPresets()
        }
    }
}

// MARK: - Active Split Card
struct ActiveSplitCard: View {
    let split: GymSplit
    @ObservedObject var viewModel: SplitViewModel
    @State private var showEditSheet = false
    @State private var showSkipConfirm = false
    @State private var showSwapSheet = false
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        Text(split.name)
                            .font(.title3)
                            .fontWeight(.semibold)
                        
                        Text("Active")
                            .font(.caption)
                            .fontWeight(.medium)
                            .foregroundStyle(.white)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(Color.pulseGreen)
                            .cornerRadius(8)
                    }
                    
                    if let description = split.description {
                        Text(description)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                
                Spacer()
                
                Menu {
                    Button {
                        showEditSheet = true
                    } label: {
                        Label("Edit Program", systemImage: "pencil")
                    }
                    
                    if split.todayWorkout != nil {
                        Button {
                            showSkipConfirm = true
                        } label: {
                            Label("Skip Today", systemImage: "forward.fill")
                        }
                        
                        Button {
                            showSwapSheet = true
                        } label: {
                            Label("Swap Days", systemImage: "arrow.left.arrow.right")
                        }
                    }
                } label: {
                    Image(systemName: "ellipsis.circle")
                        .foregroundStyle(.secondary)
                        .font(.title3)
                }
            }
            
            // Weekly overview with interactive days
            InteractiveWeeklyOverview(days: split.days, splitId: split.id, viewModel: viewModel)
            
            // Today's workout quick action
            if let todayWorkout = split.todayWorkout {
                Divider()
                
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Today: \(todayWorkout.name)")
                            .font(.subheadline)
                            .fontWeight(.medium)
                        Text("\(todayWorkout.exercises.count) exercises")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    
                    Spacer()
                    
                    NavigationLink {
                        WorkoutSessionView(workout: todayWorkout)
                    } label: {
                        HStack {
                            Image(systemName: "play.fill")
                            Text("Start")
                        }
                        .font(.subheadline)
                        .fontWeight(.medium)
                        .foregroundStyle(.white)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 8)
                        .background(Color.pulseGreen)
                        .cornerRadius(20)
                    }
                }
            }
        }
        .padding()
        .background(Color.pulseGreen.opacity(0.08))
        .cornerRadius(16)
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(Color.pulseGreen.opacity(0.3), lineWidth: 1)
        )
        .sheet(isPresented: $showEditSheet) {
            EditSplitView(split: split, viewModel: viewModel)
        }
        .sheet(isPresented: $showSwapSheet) {
            SwapDaysView(split: split, viewModel: viewModel)
        }
        .confirmationDialog("Skip Today's Workout?", isPresented: $showSkipConfirm) {
            Button("Skip Today", role: .destructive) {
                Task {
                    await viewModel.skipDay(splitId: split.id, date: Date())
                }
            }
        } message: {
            Text("This will mark today as a rest day. You can still manually start a workout if you change your mind.")
        }
    }
}

// MARK: - Interactive Weekly Overview
struct InteractiveWeeklyOverview: View {
    let days: [SplitDay]
    let splitId: String
    @ObservedObject var viewModel: SplitViewModel
    
    private let todayIndex: Int = {
        let weekday = Calendar.current.component(.weekday, from: Date())
        // Convert from Sunday=1 to Monday=0
        return weekday == 1 ? 6 : weekday - 2
    }()
    
    var body: some View {
        HStack(spacing: 4) {
            ForEach(days.sorted(by: { $0.dayIndex < $1.dayIndex }), id: \.day) { day in
                let isToday = day.dayIndex == todayIndex
                VStack(spacing: 4) {
                    Text(String(day.dayName.prefix(3)))
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(isToday ? Color.pulseGreen : .secondary)
                    
                    ZStack {
                        RoundedRectangle(cornerRadius: 6)
                            .fill(day.isRest ? Color.gray.opacity(0.2) : Color.pulseGreen.opacity(isToday ? 0.3 : 0.15))
                            .frame(height: 32)
                        
                        if isToday {
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(Color.pulseGreen, lineWidth: 2)
                                .frame(height: 32)
                        }
                        
                        Text(day.isRest ? "Rest" : day.name)
                            .font(.system(size: 10, weight: day.isRest ? .regular : .medium))
                            .foregroundStyle(day.isRest ? .secondary : .primary)
                            .lineLimit(1)
                    }
                }
                .frame(maxWidth: .infinity)
            }
        }
    }
}

// MARK: - Swap Days View
struct SwapDaysView: View {
    let split: GymSplit
    @ObservedObject var viewModel: SplitViewModel
    @Environment(\.dismiss) var dismiss
    
    @State private var selectedFromDay: Int = 0
    @State private var selectedToDay: Int = 1
    
    private let weekDates: [Date] = {
        let calendar = Calendar.current
        let today = Date()
        let weekday = calendar.component(.weekday, from: today)
        let mondayOffset = weekday == 1 ? -6 : 2 - weekday
        let monday = calendar.date(byAdding: .day, value: mondayOffset, to: today)!
        
        return (0..<7).compactMap { calendar.date(byAdding: .day, value: $0, to: monday) }
    }()
    
    var body: some View {
        NavigationStack {
            Form {
                Section("Swap workout days for this week") {
                    Picker("From", selection: $selectedFromDay) {
                        ForEach(Array(split.days.enumerated()), id: \.offset) { index, day in
                            Text("\(day.day): \(day.isRest ? "Rest" : day.name)")
                                .tag(index)
                        }
                    }
                    
                    Picker("To", selection: $selectedToDay) {
                        ForEach(Array(split.days.enumerated()), id: \.offset) { index, day in
                            Text("\(day.day): \(day.isRest ? "Rest" : day.name)")
                                .tag(index)
                        }
                    }
                }
                
                Section {
                    Text("This will swap the workouts for these two days this week only. Your program template will not be changed.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Swap Days")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Swap") {
                        Task {
                            await viewModel.swapDays(
                                splitId: split.id,
                                fromDate: weekDates[selectedFromDay],
                                toDate: weekDates[selectedToDay]
                            )
                            dismiss()
                        }
                    }
                    .disabled(selectedFromDay == selectedToDay)
                }
            }
        }
    }
}

// MARK: - Split Card
struct SplitCard: View {
    let split: GymSplit
    @ObservedObject var viewModel: SplitViewModel
    @State private var showDeleteConfirm = false
    @State private var showEditSheet = false
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(split.name)
                        .font(.headline)
                    
                    if let description = split.description {
                        Text(description)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                
                Spacer()
                
                Menu {
                    Button {
                        Task { await viewModel.setActive(split.id) }
                    } label: {
                        Label("Set Active", systemImage: "checkmark.circle")
                    }
                    
                    Button {
                        showEditSheet = true
                    } label: {
                        Label("Edit", systemImage: "pencil")
                    }
                    
                    Button(role: .destructive) {
                        showDeleteConfirm = true
                    } label: {
                        Label("Delete", systemImage: "trash")
                    }
                } label: {
                    Image(systemName: "ellipsis.circle")
                        .foregroundStyle(.secondary)
                }
            }
            
            // Mini weekly overview
            HStack(spacing: 4) {
                ForEach(split.days, id: \.day) { day in
                    VStack(spacing: 2) {
                        Text(String(day.day.prefix(3)))
                            .font(.system(size: 10))
                            .foregroundStyle(.secondary)
                        
                        Circle()
                            .fill(day.isRest ? Color.gray.opacity(0.3) : Color.pulseGreen.opacity(0.6))
                            .frame(width: 8, height: 8)
                    }
                }
            }
        }
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(12)
        .confirmationDialog("Delete Program", isPresented: $showDeleteConfirm) {
            Button("Delete", role: .destructive) {
                Task { await viewModel.deleteSplit(split.id) }
            }
        } message: {
            Text("Are you sure you want to delete '\(split.name)'?")
        }
        .sheet(isPresented: $showEditSheet) {
            EditSplitView(split: split, viewModel: viewModel)
        }
    }
}

// MARK: - Preset Card
struct PresetCard: View {
    let preset: GymSplit
    let onUse: () -> Void
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(preset.name)
                        .font(.headline)
                    
                    if let description = preset.description {
                        Text(description)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                
                Spacer()
                
                Button(action: onUse) {
                    HStack {
                        Image(systemName: "doc.on.doc")
                        Text("Use")
                    }
                    .font(.subheadline)
                    .fontWeight(.medium)
                    .foregroundStyle(Color.pulseGreen)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(Color.pulseGreen.opacity(0.1))
                    .cornerRadius(8)
                }
            }
            
            WeeklyOverview(days: preset.days)
            
            // Exercise preview
            let allExercises = Array(Set(preset.days.flatMap { $0.exercises }))
            if !allExercises.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(allExercises.prefix(8), id: \.self) { exercise in
                            Text(exercise)
                                .font(.caption2)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(Color(.systemGray5))
                                .cornerRadius(6)
                        }
                        if allExercises.count > 8 {
                            Text("+\(allExercises.count - 8) more")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                        }
                    }
                }
            }
        }
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(12)
    }
}

// MARK: - Weekly Overview
struct WeeklyOverview: View {
    let days: [SplitDay]
    
    var body: some View {
        HStack(spacing: 4) {
            ForEach(days.sorted(by: { $0.dayIndex < $1.dayIndex }), id: \.day) { day in
                VStack(spacing: 4) {
                    Text(String(day.dayName.prefix(3)))
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(.secondary)
                    
                    ZStack {
                        RoundedRectangle(cornerRadius: 6)
                            .fill(day.isRest ? Color.gray.opacity(0.2) : Color.pulseGreen.opacity(0.15))
                            .frame(height: 32)
                        
                        Text(day.isRest ? "Rest" : day.name)
                            .font(.system(size: 10, weight: day.isRest ? .regular : .medium))
                            .foregroundStyle(day.isRest ? .secondary : .primary)
                            .lineLimit(1)
                    }
                }
                .frame(maxWidth: .infinity)
            }
        }
    }
}

// MARK: - Create Split View
struct CreateSplitView: View {
    @ObservedObject var viewModel: SplitViewModel
    @Environment(\.dismiss) var dismiss
    
    @State private var name = ""
    @State private var description = ""
    @State private var days: [SplitDayInput] = [
        SplitDayInput(dayName: "Monday", workoutName: "", exercises: "", isRest: false),
        SplitDayInput(dayName: "Tuesday", workoutName: "", exercises: "", isRest: false),
        SplitDayInput(dayName: "Wednesday", workoutName: "", exercises: "", isRest: false),
        SplitDayInput(dayName: "Thursday", workoutName: "", exercises: "", isRest: false),
        SplitDayInput(dayName: "Friday", workoutName: "", exercises: "", isRest: false),
        SplitDayInput(dayName: "Saturday", workoutName: "", exercises: "", isRest: false),
        SplitDayInput(dayName: "Sunday", workoutName: "", exercises: "", isRest: true),
    ]
    
    var body: some View {
        NavigationStack {
            Form {
                Section("Program Info") {
                    TextField("Program Name", text: $name)
                    TextField("Description (optional)", text: $description)
                }
                
                Section("Weekly Schedule") {
                    ForEach($days) { $day in
                        DayInputRow(day: $day)
                    }
                }
            }
            .navigationTitle("New Program")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Create") {
                        Task {
                            await viewModel.createSplit(name: name, description: description, days: days)
                            dismiss()
                        }
                    }
                    .disabled(name.isEmpty)
                }
            }
        }
    }
}

struct DayInputRow: View {
    @Binding var day: SplitDayInput
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(day.dayName)
                    .fontWeight(.medium)
                Spacer()
                Toggle("Rest", isOn: $day.isRest)
                    .labelsHidden()
                Text("Rest")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            
            if !day.isRest {
                TextField("Workout name (e.g., Push)", text: $day.workoutName)
                    .textFieldStyle(.roundedBorder)
                
                TextField("Exercises (comma separated)", text: $day.exercises)
                    .textFieldStyle(.roundedBorder)
                    .font(.caption)
            }
        }
        .padding(.vertical, 4)
    }
}

struct SplitDayInput: Identifiable {
    let id = UUID()
    var dayName: String
    var workoutName: String
    var exercises: String
    var isRest: Bool
}

// MARK: - Workout Session View (Navigation Destination)
struct WorkoutSessionView: View {
    let workout: SplitDay
    
    var body: some View {
        WorkoutLogView()
            .navigationTitle(workout.name)
    }
}

// MARK: - Models
struct GymSplit: Identifiable, Decodable {
    let id: String
    let name: String
    let description: String?
    let days: [SplitDay]
    let isActive: Bool
    let isPreset: Bool
    
    var todayWorkout: SplitDay? {
        // Calendar weekday: 1=Sunday, 2=Monday, ... 7=Saturday
        // Database format: 0=Monday, 1=Tuesday, ... 6=Sunday
        let jsDay = Calendar.current.component(.weekday, from: Date())
        let todayIndex = jsDay == 1 ? 6 : jsDay - 2  // Convert to 0=Monday format
        return days.first { $0.dayIndex == todayIndex && !$0.isRest }
    }
    
    enum CodingKeys: String, CodingKey {
        case id, name, description, days
        case isActive = "is_active"
        case isPreset = "is_preset"
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(String.self, forKey: .id)
        name = try container.decode(String.self, forKey: .name)
        description = try container.decodeIfPresent(String.self, forKey: .description)
        isActive = try container.decodeIfPresent(Bool.self, forKey: .isActive) ?? false
        isPreset = try container.decodeIfPresent(Bool.self, forKey: .isPreset) ?? false
        
        // Decode days from JSONB
        if let daysData = try? container.decode([SplitDay].self, forKey: .days) {
            days = daysData
        } else {
            days = []
        }
    }
}

struct SplitDay: Codable, Identifiable {
    var id: String { day }
    let day: String  // "Monday", "Tuesday", etc. OR numeric string "0"-"6"
    let name: String
    let exercises: [String]
    let isRest: Bool
    
    // Convert day index to day name for display
    var dayName: String {
        let dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
        if let index = Int(day), index >= 0 && index < 7 {
            return dayNames[index]
        }
        return day // Already a day name
    }
    
    // Get numeric index for comparison
    var dayIndex: Int {
        let dayNameToIndex = ["Monday": 0, "Tuesday": 1, "Wednesday": 2, "Thursday": 3,
                              "Friday": 4, "Saturday": 5, "Sunday": 6]
        if let index = Int(day) {
            return index
        }
        return dayNameToIndex[day] ?? 0
    }
    
    enum CodingKeys: String, CodingKey {
        case day, name, exercises
        case isRest = "is_rest"
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        name = try container.decode(String.self, forKey: .name)
        exercises = try container.decodeIfPresent([String].self, forKey: .exercises) ?? []
        isRest = try container.decodeIfPresent(Bool.self, forKey: .isRest) ?? false
        
        // Handle day as either Int or String
        if let dayInt = try? container.decode(Int.self, forKey: .day) {
            day = String(dayInt)
        } else if let dayString = try? container.decode(String.self, forKey: .day) {
            day = dayString
        } else {
            day = "0"
        }
    }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(day, forKey: .day)
        try container.encode(name, forKey: .name)
        try container.encode(exercises, forKey: .exercises)
        try container.encode(isRest, forKey: .isRest)
    }
}

// MARK: - ViewModel
@MainActor
class SplitViewModel: ObservableObject {
    @Published var splits: [GymSplit] = []
    @Published var presetSplits: [GymSplit] = []
    @Published var isLoading = false
    
    func fetchSplits() async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            let data: [GymSplit] = try await supabase
                .from("gym_splits")
                .select("*")
                .eq("user_id", value: session.user.id.uuidString)
                .order("created_at", ascending: false)
                .execute()
                .value
            
            splits = data
        } catch {
            print("❌ Error fetching splits: \(error)")
        }
    }
    
    func fetchPresets() async {
        do {
            let data: [GymSplit] = try await supabase
                .from("gym_splits")
                .select("*")
                .is("user_id", value: nil)
                .eq("is_preset", value: true)
                .execute()
                .value
            
            presetSplits = data
        } catch {
            print("❌ Error fetching presets: \(error)")
        }
    }
    
    func createSplit(name: String, description: String, days: [SplitDayInput]) async {
        guard let session = try? await supabase.auth.session else { return }
        
        // Map day names to numeric indices (0=Monday, 6=Sunday)
        let dayNameToIndex: [String: Int] = [
            "Monday": 0, "Tuesday": 1, "Wednesday": 2, "Thursday": 3,
            "Friday": 4, "Saturday": 5, "Sunday": 6
        ]
        
        do {
            // Create days with numeric indices for database
            struct SplitDayNumeric: Encodable {
                let day: Int
                let name: String
                let exercises: [String]
                let is_rest: Bool
            }
            
            let splitDays = days.map { day in
                SplitDayNumeric(
                    day: dayNameToIndex[day.dayName] ?? 0,
                    name: day.isRest ? "Rest" : day.workoutName,
                    exercises: day.isRest ? [] : day.exercises.split(separator: ",").map { String($0).trimmingCharacters(in: .whitespaces) },
                    is_rest: day.isRest
                )
            }
            
            // First deactivate all other splits
            try await supabase
                .from("gym_splits")
                .update(["is_active": false])
                .eq("user_id", value: session.user.id.uuidString)
                .execute()
            
            // Insert new split
            struct SplitInsertNumeric: Encodable {
                let user_id: String
                let name: String
                let description: String?
                let days: [SplitDayNumeric]
                let is_active: Bool
                let is_preset: Bool
            }
            
            let insert = SplitInsertNumeric(
                user_id: session.user.id.uuidString,
                name: name,
                description: description.isEmpty ? nil : description,
                days: splitDays,
                is_active: true,
                is_preset: false
            )
            
            try await supabase
                .from("gym_splits")
                .insert(insert)
                .execute()
            
            await fetchSplits()
            HapticManager.shared.notification(type: .success)
            
        } catch {
            print("❌ Error creating split: \(error)")
        }
    }
    
    func copyPreset(_ preset: GymSplit) async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            // Deactivate all
            try await supabase
                .from("gym_splits")
                .update(["is_active": false])
                .eq("user_id", value: session.user.id.uuidString)
                .execute()
            
            // Convert days to numeric format
            struct SplitDayNumeric: Encodable {
                let day: Int
                let name: String
                let exercises: [String]
                let is_rest: Bool
            }
            
            struct SplitInsertNumeric: Encodable {
                let user_id: String
                let name: String
                let description: String?
                let days: [SplitDayNumeric]
                let is_active: Bool
                let is_preset: Bool
            }
            
            // Use dayIndex which properly handles both string and int day values
            let numericDays = preset.days.map { day in
                SplitDayNumeric(
                    day: day.dayIndex,
                    name: day.name,
                    exercises: day.exercises,
                    is_rest: day.isRest
                )
            }
            
            let insert = SplitInsertNumeric(
                user_id: session.user.id.uuidString,
                name: preset.name,
                description: preset.description,
                days: numericDays,
                is_active: true,
                is_preset: false
            )
            
            try await supabase
                .from("gym_splits")
                .insert(insert)
                .execute()
            
            await fetchSplits()
            HapticManager.shared.notification(type: .success)
            
        } catch {
            print("❌ Error copying preset: \(error)")
        }
    }
    
    func setActive(_ splitId: String) async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            let now = ISO8601DateFormatter().string(from: Date())
            
            // Deactivate all currently active splits and set their deactivated_at
            struct DeactivateUpdate: Encodable {
                let is_active: Bool
                let deactivated_at: String
            }
            try await supabase
                .from("gym_splits")
                .update(DeactivateUpdate(is_active: false, deactivated_at: now))
                .eq("user_id", value: session.user.id.uuidString)
                .eq("is_active", value: true)
                .execute()
            
            // Record the activation in history for the previous active split
            if let previousActive = splits.first(where: { $0.isActive }) {
                try await recordActivationHistory(splitId: previousActive.id, deactivatedAt: now)
            }
            
            // Activate selected and set activated_at
            struct ActivateUpdate: Encodable {
                let is_active: Bool
                let activated_at: String
                let deactivated_at: String?
            }
            try await supabase
                .from("gym_splits")
                .update(ActivateUpdate(is_active: true, activated_at: now, deactivated_at: nil))
                .eq("id", value: splitId)
                .execute()
            
            // Get starting weight for the new activation
            struct WeightRow: Decodable { let weight_kg: Double }
            let weights: [WeightRow] = try await supabase
                .from("weight_entries")
                .select("weight_kg")
                .eq("user_id", value: session.user.id.uuidString)
                .order("date", ascending: false)
                .limit(1)
                .execute()
                .value
            
            if let currentWeight = weights.first?.weight_kg {
                try await supabase
                    .from("gym_splits")
                    .update(["starting_weight_kg": currentWeight])
                    .eq("id", value: splitId)
                    .execute()
            }
            
            await fetchSplits()
            HapticManager.shared.notification(type: .success)
            
        } catch {
            print("❌ Error setting active: \(error)")
        }
    }
    
    // Record activation history for analytics
    private func recordActivationHistory(splitId: String, deactivatedAt: String) async throws {
        guard let session = try? await supabase.auth.session else { return }
        
        // Get the split's activation details
        struct SplitActivation: Decodable {
            let activated_at: String?
            let starting_weight_kg: Double?
        }
        
        let splits: [SplitActivation] = try await supabase
            .from("gym_splits")
            .select("activated_at, starting_weight_kg")
            .eq("id", value: splitId)
            .limit(1)
            .execute()
            .value
        
        guard let split = splits.first, let activatedAt = split.activated_at else { return }
        
        // Get ending weight
        struct WeightRow: Decodable { let weight_kg: Double }
        let weights: [WeightRow] = try await supabase
            .from("weight_entries")
            .select("weight_kg")
            .eq("user_id", value: session.user.id.uuidString)
            .order("date", ascending: false)
            .limit(1)
            .execute()
            .value
        
        struct HistoryInsert: Encodable {
            let split_id: String
            let user_id: String
            let activated_at: String
            let deactivated_at: String
            let starting_weight_kg: Double?
            let ending_weight_kg: Double?
        }
        
        try await supabase
            .from("split_activation_history")
            .insert(HistoryInsert(
                split_id: splitId,
                user_id: session.user.id.uuidString,
                activated_at: activatedAt,
                deactivated_at: deactivatedAt,
                starting_weight_kg: split.starting_weight_kg,
                ending_weight_kg: weights.first?.weight_kg
            ))
            .execute()
    }
    
    func deleteSplit(_ splitId: String) async {
        do {
            try await supabase
                .from("gym_splits")
                .delete()
                .eq("id", value: splitId)
                .execute()
            
            await fetchSplits()
            
        } catch {
            print("❌ Error deleting split: \(error)")
        }
    }
    
    func updateSplit(_ splitId: String, name: String, description: String, days: [SplitDayInput]) async {
        guard let session = try? await supabase.auth.session else { return }
        
        let dayNameToIndex: [String: Int] = [
            "Monday": 0, "Tuesday": 1, "Wednesday": 2, "Thursday": 3,
            "Friday": 4, "Saturday": 5, "Sunday": 6
        ]
        
        do {
            struct SplitDayNumeric: Encodable {
                let day: Int
                let name: String
                let exercises: [String]
                let is_rest: Bool
            }
            
            let splitDays = days.map { day in
                SplitDayNumeric(
                    day: dayNameToIndex[day.dayName] ?? 0,
                    name: day.isRest ? "Rest" : day.workoutName,
                    exercises: day.isRest ? [] : day.exercises.split(separator: ",").map { String($0).trimmingCharacters(in: .whitespaces) },
                    is_rest: day.isRest
                )
            }
            
            struct SplitUpdate: Encodable {
                let name: String
                let description: String?
                let days: [SplitDayNumeric]
            }
            
            try await supabase
                .from("gym_splits")
                .update(SplitUpdate(
                    name: name,
                    description: description.isEmpty ? nil : description,
                    days: splitDays
                ))
                .eq("id", value: splitId)
                .execute()
            
            await fetchSplits()
            HapticManager.shared.notification(type: .success)
            
        } catch {
            print("❌ Error updating split: \(error)")
        }
    }
    
    // Skip a day (create a one-time override)
    func skipDay(splitId: String, date: Date) async {
        guard let session = try? await supabase.auth.session else { return }
        
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        
        do {
            struct OverrideInsert: Encodable {
                let user_id: String
                let split_id: String
                let original_date: String
                let reason: String
            }
            
            try await supabase
                .from("workout_schedule_overrides")
                .insert(OverrideInsert(
                    user_id: session.user.id.uuidString,
                    split_id: splitId,
                    original_date: formatter.string(from: date),
                    reason: "skipped"
                ))
                .execute()
            
            HapticManager.shared.notification(type: .success)
        } catch {
            print("❌ Error skipping day: \(error)")
        }
    }
    
    // Swap two days in the current week
    func swapDays(splitId: String, fromDate: Date, toDate: Date) async {
        guard let session = try? await supabase.auth.session else { return }
        
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        
        do {
            struct SwapInsert: Encodable {
                let user_id: String
                let split_id: String
                let original_date: String
                let swapped_with_date: String
                let reason: String
            }
            
            // Create swap records for both directions
            try await supabase
                .from("workout_schedule_overrides")
                .insert([
                    SwapInsert(
                        user_id: session.user.id.uuidString,
                        split_id: splitId,
                        original_date: formatter.string(from: fromDate),
                        swapped_with_date: formatter.string(from: toDate),
                        reason: "swapped"
                    ),
                    SwapInsert(
                        user_id: session.user.id.uuidString,
                        split_id: splitId,
                        original_date: formatter.string(from: toDate),
                        swapped_with_date: formatter.string(from: fromDate),
                        reason: "swapped"
                    )
                ])
                .execute()
            
            HapticManager.shared.notification(type: .success)
        } catch {
            print("❌ Error swapping days: \(error)")
        }
    }
}

// MARK: - Edit Split View
struct EditSplitView: View {
    let split: GymSplit
    @ObservedObject var viewModel: SplitViewModel
    @Environment(\.dismiss) var dismiss
    
    @State private var name: String = ""
    @State private var description: String = ""
    @State private var days: [SplitDayInput] = []
    
    var body: some View {
        NavigationStack {
            Form {
                Section("Program Info") {
                    TextField("Program Name", text: $name)
                    TextField("Description (optional)", text: $description)
                }
                
                Section("Weekly Schedule") {
                    ForEach($days) { $day in
                        DayInputRow(day: $day)
                    }
                }
            }
            .navigationTitle("Edit Program")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await viewModel.updateSplit(split.id, name: name, description: description, days: days)
                            dismiss()
                        }
                    }
                    .disabled(name.isEmpty)
                }
            }
            .onAppear {
                name = split.name
                description = split.description ?? ""
                
                // Convert split days to input format
                let dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
                days = dayNames.map { dayName in
                    if let existingDay = split.days.first(where: { $0.day == dayName }) {
                        return SplitDayInput(
                            dayName: dayName,
                            workoutName: existingDay.isRest ? "" : existingDay.name,
                            exercises: existingDay.exercises.joined(separator: ", "),
                            isRest: existingDay.isRest
                        )
                    } else {
                        return SplitDayInput(dayName: dayName, workoutName: "", exercises: "", isRest: true)
                    }
                }
            }
        }
    }
}

#Preview {
    SplitManagerView()
}
