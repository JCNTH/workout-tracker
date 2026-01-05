import SwiftUI

struct TodayView: View {
    @StateObject private var viewModel = TodayViewModel()
    @StateObject private var healthKit = HealthKitService.shared
    @State private var showWeightEntry = false
    @State private var showMacroEntry = false
    
    @State private var isAppeared = false
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    // Header with Date and Streak
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(Date(), format: .dateTime.weekday(.wide))
                                .font(.title2)
                                .fontWeight(.semibold)
                            Text(Date(), format: .dateTime.month().day())
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                        }
                        .opacity(isAppeared ? 1 : 0)
                        .offset(y: isAppeared ? 0 : -10)
                        
                        Spacer()
                        
                        if viewModel.currentStreak > 0 {
                            HStack(spacing: 4) {
                                Image(systemName: "flame.fill")
                                    .foregroundStyle(.orange)
                                Text("\(viewModel.currentStreak) day streak")
                                    .font(.subheadline)
                                    .fontWeight(.medium)
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(Color.orange.opacity(0.15))
                            .cornerRadius(20)
                            .scaleEffect(isAppeared ? 1 : 0.8)
                            .opacity(isAppeared ? 1 : 0)
                        }
                    }
                    .padding(.horizontal)
                    
                    // Week Overview Strip
                    if let split = viewModel.activeSplit {
                        WeekOverviewStrip(
                            splitName: split.name,
                            days: split.days,
                            todayIndex: viewModel.todayDayIndex,
                            dayNames: viewModel.dayNames
                        )
                        .padding(.horizontal)
                        .scaleEffect(isAppeared ? 1 : 0.95)
                        .opacity(isAppeared ? 1 : 0)
                    }
                    
                    // Today's Workout - Primary Action
                    TodayWorkoutCard(
                        splitDay: viewModel.todaySplitDay,
                        exercises: viewModel.todayExercises,
                        isRestDay: viewModel.isRestDay
                    )
                    .padding(.horizontal)
                    .scaleEffect(isAppeared ? 1 : 0.9)
                    .opacity(isAppeared ? 1 : 0)
                    
                    // Quick Actions Row
                    HStack(spacing: 12) {
                        // Weight Card
                        QuickActionCard(
                            icon: "scalemass.fill",
                            iconColor: .blue,
                            title: "Weight",
                            value: viewModel.currentWeight.map { String(format: "%.1f kg", $0) } ?? "Log",
                            onTap: { showWeightEntry = true }
                        )
                        .scaleEffect(isAppeared ? 1 : 0.9)
                        .opacity(isAppeared ? 1 : 0)
                        
                        // Food Card
                        QuickActionCard(
                            icon: "fork.knife",
                            iconColor: .pulseGreen,
                            title: "Food",
                            value: "\(Int(viewModel.todayCalories)) cal",
                            onTap: { showMacroEntry = true }
                        )
                        .scaleEffect(isAppeared ? 1 : 0.9)
                        .opacity(isAppeared ? 1 : 0)
                    }
                    .padding(.horizontal)
                    
                    // Steps Card
                    StepsCard(
                        steps: healthKit.todaySteps,
                        goal: healthKit.stepsGoal,
                        distance: healthKit.todayDistance,
                        isLoading: healthKit.isLoadingSteps,
                        isAuthorized: healthKit.isAuthorized,
                        onAuthorize: {
                            Task { await healthKit.requestAuthorization() }
                        }
                    )
                    .padding(.horizontal)
                    .scaleEffect(isAppeared ? 1 : 0.9)
                    .opacity(isAppeared ? 1 : 0)
                    
                    // Detailed Nutrition Card
                    MacrosCard(
                        calories: viewModel.todayCalories,
                        protein: viewModel.todayProtein,
                        carbs: viewModel.todayCarbs,
                        fat: viewModel.todayFat,
                        calorieGoal: viewModel.calorieGoal,
                        onTap: { showMacroEntry = true }
                    )
                    .padding(.horizontal)
                }
                .padding(.vertical)
            }
            .navigationTitle("Today")
            .refreshable {
                await viewModel.fetchData()
                await healthKit.refreshStepsIfAuthorized()
            }
            .sheet(isPresented: $showWeightEntry) {
                QuickWeightEntry(viewModel: viewModel)
                    .presentationDetents([.height(220)])
                    .presentationBackground(Color(.systemBackground))
            }
            .sheet(isPresented: $showMacroEntry) {
                QuickMacroEntry(viewModel: viewModel)
                    .presentationDetents([.medium])
                    .presentationBackground(Color(.systemBackground))
            }
        }
        .task {
            await viewModel.fetchData()
            // Always try to fetch steps - will work if HealthKit was previously authorized
            await healthKit.refreshStepsIfAuthorized()
        }
        .onAppear {
            withAnimation(.spring(response: 0.6, dampingFraction: 0.8)) {
                isAppeared = true
            }
        }
    }
}

// MARK: - Week Overview Strip
struct WeekOverviewStrip: View {
    let splitName: String
    let days: [SplitDayData]
    let todayIndex: Int
    let dayNames: [String]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(splitName)
                    .font(.subheadline)
                    .fontWeight(.medium)
                    .foregroundStyle(.secondary)
                Spacer()
                NavigationLink {
                    SplitManagerView()
                } label: {
                    Text("Edit")
                        .font(.caption)
                        .foregroundStyle(Color.pulseGreen)
                }
            }
            
            HStack(spacing: 4) {
                ForEach(0..<7, id: \.self) { index in
                    let dayData = days.first(where: { $0.day == index })
                    let isToday = index == todayIndex
                    
                    VStack(spacing: 4) {
                        Text(dayNames[index])
                            .font(.system(size: 10, weight: .medium))
                            .foregroundStyle(isToday ? Color.pulseGreen : .secondary)
                        
                        Text(dayData?.is_rest == true ? "Rest" : dayData?.name ?? "-")
                            .font(.system(size: 9, weight: isToday ? .semibold : .regular))
                            .lineLimit(1)
                            .foregroundStyle(isToday ? .primary : .secondary)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 8)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(dayData?.is_rest == true ? Color.gray.opacity(0.1) : Color.pulseGreen.opacity(0.1))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(isToday ? Color.pulseGreen : Color.clear, lineWidth: 2)
                    )
                }
            }
        }
        .padding()
        .background(.ultraThinMaterial)
        .cornerRadius(16)
    }
}

// MARK: - Quick Action Card
struct QuickActionCard: View {
    let icon: String
    let iconColor: Color
    let title: String
    let value: String
    let onTap: () -> Void
    
    @State private var isPressed = false
    
    var body: some View {
        Button(action: {
            withAnimation(.spring(response: 0.3, dampingFraction: 0.6)) {
                isPressed = true
            }
            HapticManager.shared.impact(style: .light)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
                withAnimation(.spring(response: 0.3, dampingFraction: 0.6)) {
                    isPressed = false
                }
                onTap()
            }
        }) {
            VStack(spacing: 8) {
                Image(systemName: icon)
                    .font(.title2)
                    .foregroundStyle(iconColor)
                    .scaleEffect(isPressed ? 1.1 : 1.0)
                
                Text(title)
                    .font(.caption)
                    .fontWeight(.medium)
                
                Text(value)
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .background(.ultraThinMaterial)
            .cornerRadius(12)
            .scaleEffect(isPressed ? 0.95 : 1.0)
            .shadow(color: iconColor.opacity(isPressed ? 0.3 : 0), radius: isPressed ? 8 : 0)
        }
        .buttonStyle(.plain)
    }
}


// MARK: - Macros Card
struct MacrosCard: View {
    let calories: Double
    let protein: Double
    let carbs: Double
    let fat: Double
    let calorieGoal: Double
    let onTap: () -> Void
    
    var body: some View {
        Button(action: onTap) {
            VStack(spacing: 12) {
                HStack {
                    Text("Today's Macros")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    Spacer()
                    Image(systemName: "plus.circle.fill")
                        .foregroundStyle(Color.pulseGreen)
                }
                
                // Calories
                HStack {
                    Text("\(Int(calories))")
                        .font(.system(size: 28, weight: .semibold))
                    Text("/ \(Int(calorieGoal)) cal")
                        .foregroundStyle(.secondary)
                    Spacer()
                }
                
                // Progress bar
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        RoundedRectangle(cornerRadius: 4)
                            .fill(Color.pulseGreen.opacity(0.2))
                        RoundedRectangle(cornerRadius: 4)
                            .fill(Color.pulseGreen)
                            .frame(width: geo.size.width * min(calories / calorieGoal, 1.0))
                    }
                }
                .frame(height: 8)
                
                // Macros
                HStack(spacing: 20) {
                    MacroItem(label: "Protein", value: protein, color: .red)
                    MacroItem(label: "Carbs", value: carbs, color: .blue)
                    MacroItem(label: "Fat", value: fat, color: .yellow)
                }
            }
            .padding()
            .background(.ultraThinMaterial)
            .cornerRadius(16)
        }
        .buttonStyle(.plain)
    }
}

struct MacroItem: View {
    let label: String
    let value: Double
    let color: Color
    
    var body: some View {
        VStack(spacing: 2) {
            Text("\(Int(value))g")
                .font(.headline)
            Text(label)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
    }
}

// MARK: - Today's Workout Card
struct TodayWorkoutCard: View {
    let splitDay: String?
    let exercises: [String]
    let isRestDay: Bool
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if isRestDay {
                // Rest Day Card
                VStack(spacing: 12) {
                    Image(systemName: "moon.fill")
                        .font(.system(size: 40))
                        .foregroundStyle(.secondary)
                    
                    Text("Rest Day")
                        .font(.title2)
                        .fontWeight(.semibold)
                    
                    Text("Recovery time. You've earned it!")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 24)
            } else if let day = splitDay {
                // Workout Day Card
                HStack(alignment: .top, spacing: 16) {
                    // Workout Info
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Today's Workout")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        
                        Text(day)
                            .font(.title)
                            .fontWeight(.bold)
                        
                        Text("\(exercises.count) exercises")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                        
                        // Exercise badges
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 6) {
                                ForEach(exercises.prefix(4), id: \.self) { exercise in
                                    Text(exercise)
                                        .font(.caption)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 5)
                                        .background(Color.pulseGreen.opacity(0.1))
                                        .cornerRadius(8)
                                }
                                if exercises.count > 4 {
                                    Text("+\(exercises.count - 4)")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 5)
                                        .background(Color(.systemGray6))
                                        .cornerRadius(8)
                                }
                            }
                        }
                    }
                    
                    Spacer()
                    
                    // Start Button
                    NavigationLink {
                        WorkoutLogView(splitDay: day, exercises: exercises)
                    } label: {
                        VStack(spacing: 4) {
                            Image(systemName: "play.fill")
                                .font(.title2)
                            Text("Start")
                                .font(.caption)
                                .fontWeight(.semibold)
                        }
                        .foregroundStyle(.white)
                        .frame(width: 70, height: 70)
                        .background(Color.pulseGreen)
                        .cornerRadius(16)
                        .shadow(color: Color.pulseGreen.opacity(0.3), radius: 8, y: 4)
                    }
                }
            } else {
                // No Workout Card
                VStack(spacing: 12) {
                    Image(systemName: "dumbbell")
                        .font(.system(size: 40))
                        .foregroundStyle(.secondary)
                    
                    Text("No workout scheduled")
                        .font(.headline)
                    
                    Text("Set up a program to see your daily workout")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                    
                    NavigationLink {
                        SplitManagerView()
                    } label: {
                        Text("Set Up Program")
                            .font(.subheadline)
                            .fontWeight(.medium)
                            .foregroundStyle(.white)
                            .padding(.horizontal, 20)
                            .padding(.vertical, 10)
                            .background(Color.pulseGreen)
                            .cornerRadius(10)
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 16)
            }
        }
        .padding()
        .background(
            RoundedRectangle(cornerRadius: 20)
                .fill(Color.pulseGreen.opacity(0.05))
                .overlay(
                    RoundedRectangle(cornerRadius: 20)
                        .stroke(Color.pulseGreen.opacity(0.2), lineWidth: 2)
                )
        )
    }
}

// MARK: - Quick Weight Entry
struct QuickWeightEntry: View {
    @ObservedObject var viewModel: TodayViewModel
    @Environment(\.dismiss) var dismiss
    @State private var weight = ""
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                TextField("Weight (kg)", text: $weight)
                    .keyboardType(.decimalPad)
                    .font(.system(size: 32, weight: .semibold))
                    .multilineTextAlignment(.center)
                    .padding()
                    .background(Color(.secondarySystemBackground))
                    .cornerRadius(12)
                    .padding(.horizontal)
                
                Button {
                    if let kg = Double(weight) {
                        Task {
                            await viewModel.logWeight(kg)
                            dismiss()
                        }
                    }
                } label: {
                    Text("Save")
                        .fontWeight(.semibold)
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color.accentColor)
                        .foregroundStyle(.white)
                        .cornerRadius(12)
                }
                .disabled(Double(weight) == nil)
                .padding(.horizontal)
                
                Spacer()
            }
            .padding(.top, 20)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color(.systemBackground))
            .navigationTitle("Log Weight")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
        }
    }
}

// MARK: - Quick Macro Entry
struct QuickMacroEntry: View {
    @ObservedObject var viewModel: TodayViewModel
    @Environment(\.dismiss) var dismiss
    @State private var calories = ""
    @State private var protein = ""
    @State private var carbs = ""
    @State private var fat = ""
    
    var body: some View {
        NavigationStack {
            Form {
                Section("Quick Add") {
                    HStack {
                        Text("Calories")
                        Spacer()
                        TextField("0", text: $calories)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.trailing)
                            .frame(width: 80)
                    }
                    
                    HStack {
                        Text("Protein (g)")
                        Spacer()
                        TextField("0", text: $protein)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.trailing)
                            .frame(width: 80)
                    }
                    
                    HStack {
                        Text("Carbs (g)")
                        Spacer()
                        TextField("0", text: $carbs)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.trailing)
                            .frame(width: 80)
                    }
                    
                    HStack {
                        Text("Fat (g)")
                        Spacer()
                        TextField("0", text: $fat)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.trailing)
                            .frame(width: 80)
                    }
                }
            }
            .scrollContentBackground(.visible)
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Add Macros")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add") {
                        Task {
                            await viewModel.logMacros(
                                calories: Double(calories) ?? 0,
                                protein: Double(protein) ?? 0,
                                carbs: Double(carbs) ?? 0,
                                fat: Double(fat) ?? 0
                            )
                            dismiss()
                        }
                    }
                }
            }
        }
    }
}

// MARK: - Steps Card
struct StepsCard: View {
    let steps: Int
    let goal: Int
    let distance: Double
    let isLoading: Bool
    let isAuthorized: Bool
    let onAuthorize: () -> Void
    
    var progress: Double {
        min(1.0, Double(steps) / Double(goal))
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                HStack(spacing: 8) {
                    Image(systemName: "figure.walk")
                        .font(.title2)
                        .foregroundStyle(.green)
                    
                    Text("Steps")
                        .font(.subheadline)
                        .fontWeight(.medium)
                }
                
                Spacer()
                
                if isAuthorized {
                    Text(String(format: "%.1f km", distance))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            
            if isAuthorized {
                if isLoading {
                    HStack {
                        ProgressView()
                        Text("Loading...")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                } else {
                    // Step count
                    HStack(alignment: .bottom, spacing: 4) {
                        Text("\(steps)")
                            .font(.system(size: 32, weight: .bold))
                        Text("/ \(goal)")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .padding(.bottom, 4)
                    }
                    
                    // Progress bar
                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            RoundedRectangle(cornerRadius: 6)
                                .fill(Color.green.opacity(0.2))
                            
                            RoundedRectangle(cornerRadius: 6)
                                .fill(
                                    LinearGradient(
                                        colors: [.green, .mint],
                                        startPoint: .leading,
                                        endPoint: .trailing
                                    )
                                )
                                .frame(width: geo.size.width * progress)
                        }
                    }
                    .frame(height: 10)
                    
                    // Progress text
                    HStack {
                        Text("\(Int(progress * 100))% of daily goal")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        
                        Spacer()
                        
                        if steps >= goal {
                            HStack(spacing: 4) {
                                Image(systemName: "checkmark.circle.fill")
                                    .foregroundStyle(.green)
                                Text("Goal reached!")
                                    .fontWeight(.medium)
                            }
                            .font(.caption)
                            .foregroundStyle(.green)
                        }
                    }
                }
            } else {
                // Not authorized
                VStack(spacing: 12) {
                    Text("Enable HealthKit to track your daily steps")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                    
                    Button(action: onAuthorize) {
                        HStack {
                            Image(systemName: "heart.fill")
                            Text("Connect Health")
                        }
                        .font(.subheadline)
                        .fontWeight(.medium)
                        .foregroundStyle(.white)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 10)
                        .background(.green)
                        .cornerRadius(10)
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
            }
        }
        .padding()
        .background(.ultraThinMaterial)
        .cornerRadius(16)
    }
}

#Preview {
    TodayView()
}
