import Foundation

// MARK: - Split Day Model for JSON decoding
struct SplitDayData: Codable {
    let day: Int
    let name: String
    let exercises: [String]
    let is_rest: Bool
}

struct ActiveSplitData: Decodable {
    let id: String
    let name: String
    let days: [SplitDayData]
    let is_active: Bool
}

@MainActor
class TodayViewModel: ObservableObject {
    // Weight
    @Published var currentWeight: Double?
    @Published var weightChange7d: Double?
    
    // Macros
    @Published var todayCalories: Double = 0
    @Published var todayProtein: Double = 0
    @Published var todayCarbs: Double = 0
    @Published var todayFat: Double = 0
    @Published var calorieGoal: Double = 2650
    
    // Today's workout
    @Published var todaySplitDay: String?
    @Published var todayExercises: [String] = []
    @Published var isRestDay: Bool = false
    
    // Week overview (0=Monday, 6=Sunday)
    @Published var activeSplit: ActiveSplitData?
    @Published var todayDayIndex: Int = 0
    
    // Streak
    @Published var currentStreak: Int = 0
    
    @Published var isLoading = false
    @Published var error: String?
    
    // Day names for display (0=Monday)
    let dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    
    func fetchData() async {
        isLoading = true
        defer { isLoading = false }
        
        guard let session = try? await supabase.auth.session else {
            print("ℹ️ No session")
            return
        }
        
        let userId = session.user.id.uuidString
        
        await fetchWeight(userId: userId)
        await fetchTodayMacros(userId: userId)
        await fetchActiveSplit(userId: userId)
        await fetchGoals(userId: userId)
        await fetchStreak(userId: userId)
    }
    
    private func fetchWeight(userId: String) async {
        do {
            let weights: [WeightEntry] = try await supabase
                .from("weight_entries")
                .select()
                .eq("user_id", value: userId)
                .order("date", ascending: false)
                .limit(7)
                .execute()
                .value
            
            if let latest = weights.first {
                currentWeight = latest.weightKg
                if weights.count >= 2 {
                    weightChange7d = latest.weightKg - weights.last!.weightKg
                }
            }
        } catch {
            print("❌ Error fetching weight: \(error)")
        }
    }
    
    private func fetchTodayMacros(userId: String) async {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        let today = formatter.string(from: Date())
        
        do {
            struct MacroEntry: Decodable {
                let calories: Double
                let protein: Double
                let carbs: Double
                let fat: Double
            }
            
            let entries: [MacroEntry] = try await supabase
                .from("food_entries")
                .select("calories, protein, carbs, fat")
                .eq("user_id", value: userId)
                .eq("date", value: today)
                .execute()
                .value
            
            todayCalories = entries.reduce(0) { $0 + $1.calories }
            todayProtein = entries.reduce(0) { $0 + $1.protein }
            todayCarbs = entries.reduce(0) { $0 + $1.carbs }
            todayFat = entries.reduce(0) { $0 + $1.fat }
        } catch {
            print("❌ Error fetching macros: \(error)")
        }
    }
    
    private func fetchActiveSplit(userId: String) async {
        // JavaScript: 0=Sunday, 1=Monday...6=Saturday
        // DB stores: 0=Monday, 1=Tuesday...6=Sunday
        let jsDay = Calendar.current.component(.weekday, from: Date()) // 1=Sunday, 2=Monday...7=Saturday
        let splitDay = jsDay == 1 ? 6 : jsDay - 2 // Convert to 0=Monday, 6=Sunday
        todayDayIndex = splitDay
        
        do {
            let splits: [ActiveSplitData] = try await supabase
                .from("gym_splits")
                .select("id, name, days, is_active")
                .eq("user_id", value: userId)
                .eq("is_active", value: true)
                .limit(1)
                .execute()
                .value
            
            if let split = splits.first {
                activeSplit = split
                
                // Find today's workout from the days array
                if let todayData = split.days.first(where: { $0.day == splitDay }) {
                    isRestDay = todayData.is_rest
                    if !isRestDay {
                        todaySplitDay = todayData.name
                        todayExercises = todayData.exercises
                    }
                }
            }
        } catch {
            print("❌ Error fetching active split: \(error)")
        }
    }
    
    private func fetchStreak(userId: String) async {
        do {
            struct WorkoutDate: Decodable {
                let started_at: String
            }
            
            let workouts: [WorkoutDate] = try await supabase
                .from("workouts")
                .select("started_at")
                .eq("user_id", value: userId)
                .order("started_at", ascending: false)
                .limit(30)
                .execute()
                .value
            
            let dateFormatter = ISO8601DateFormatter()
            let uniqueDates = Set(workouts.compactMap { workout -> String? in
                guard let date = dateFormatter.date(from: workout.started_at) else { return nil }
                let formatter = DateFormatter()
                formatter.dateFormat = "yyyy-MM-dd"
                return formatter.string(from: date)
            })
            
            var streak = 0
            var checkDate = Date()
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            
            for i in 0..<14 {
                let dateStr = formatter.string(from: checkDate)
                if uniqueDates.contains(dateStr) {
                    streak += 1
                    checkDate = Calendar.current.date(byAdding: .day, value: -1, to: checkDate) ?? checkDate
                } else if i == 0 {
                    // Allow today to not have a workout yet
                    checkDate = Calendar.current.date(byAdding: .day, value: -1, to: checkDate) ?? checkDate
                } else {
                    break
                }
            }
            
            currentStreak = streak
        } catch {
            print("❌ Error fetching streak: \(error)")
        }
    }
    
    private func fetchGoals(userId: String) async {
        do {
            struct Goal: Decodable {
                let calories: Double
            }
            
            let goals: [Goal] = try await supabase
                .from("nutrition_goals")
                .select("calories")
                .eq("user_id", value: userId)
                .limit(1)
                .execute()
                .value
            
            if let goal = goals.first {
                calorieGoal = goal.calories
            }
        } catch {
            print("❌ Error fetching goals: \(error)")
        }
    }
    
    func logWeight(_ kg: Double) async {
        guard let session = try? await supabase.auth.session else { return }
        
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        
        do {
            struct WeightInsert: Encodable {
                let user_id: String
                let weight_kg: Double
                let date: String
                let source: String
            }
            
            try await supabase
                .from("weight_entries")
                .insert(WeightInsert(
                    user_id: session.user.id.uuidString,
                    weight_kg: kg,
                    date: formatter.string(from: Date()),
                    source: "manual"
                ))
                .execute()
            
            currentWeight = kg
            HapticManager.shared.notification(type: .success)
        } catch {
            print("❌ Error logging weight: \(error)")
        }
    }
    
    func logMacros(calories: Double, protein: Double, carbs: Double, fat: Double) async {
        guard let session = try? await supabase.auth.session else { return }
        
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        let timeFormatter = DateFormatter()
        timeFormatter.dateFormat = "HH:mm:ss"
        
        do {
            struct MacroInsert: Encodable {
                let user_id: String
                let date: String
                let time: String
                let food_name: String
                let serving_size: Double
                let serving_unit: String
                let servings: Double
                let calories: Double
                let protein: Double
                let carbs: Double
                let fat: Double
            }
            
            try await supabase
                .from("food_entries")
                .insert(MacroInsert(
                    user_id: session.user.id.uuidString,
                    date: formatter.string(from: Date()),
                    time: timeFormatter.string(from: Date()),
                    food_name: "Quick Add",
                    serving_size: 1,
                    serving_unit: "serving",
                    servings: 1,
                    calories: calories,
                    protein: protein,
                    carbs: carbs,
                    fat: fat
                ))
                .execute()
            
            todayCalories += calories
            todayProtein += protein
            todayCarbs += carbs
            todayFat += fat
            
            HapticManager.shared.notification(type: .success)
        } catch {
            print("❌ Error logging macros: \(error)")
        }
    }
}
