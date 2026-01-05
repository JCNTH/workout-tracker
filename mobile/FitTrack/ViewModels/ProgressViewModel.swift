import Foundation
import Supabase

// MARK: - Weekly Insights Response
struct WeeklyInsightsResponse: Decodable {
    let success: Bool
    let stats: InsightsStats?
    let exercise_summary: [String: ExerciseSummary]?
    let ai_insights: String?
    let ai_available: Bool
    
    struct InsightsStats: Decodable {
        let current_weight_kg: Double?
        let weight_change_kg: Double?
        let estimated_tdee: Int?
        let avg_daily_calories: Int?
        let avg_daily_protein_g: Int?
        let workouts_completed: Int?
        let active_split: String?
    }
    
    struct ExerciseSummary: Decodable {
        let sets_logged: Int
        let max_weight_kg: Double
    }
}

@MainActor
class ProgressViewModel: ObservableObject {
    @Published var timeRange = 90
    @Published var weightEntries: [WeightTrendEntry] = []
    @Published var weightChange: Double = 0
    @Published var personalRecords: [PersonalRecord] = []
    @Published var liftProgress: [String: [LiftDataPoint]] = [:]
    @Published var isLoading = false
    
    // AI Insights
    @Published var insights: WeeklyInsightsResponse?
    @Published var insightsLoading = false
    @Published var insightsError: String?
    
    func fetchData() async {
        isLoading = true
        defer { isLoading = false }
        
        guard let session = try? await supabase.auth.session else {
            print("ℹ️ No session")
            return
        }
        
        let userId = session.user.id.uuidString
        
        await fetchWeightEntries(userId: userId)
        await fetchPersonalRecords(userId: userId)
        await fetchLiftProgress(userId: userId)
        await fetchInsights()
    }
    
    func fetchInsights() async {
        insightsLoading = true
        insightsError = nil
        defer { insightsLoading = false }
        
        guard let session = try? await supabase.auth.session else { return }
        let userId = session.user.id.uuidString
        
        do {
            // Get date range for this week
            let calendar = Calendar.current
            let today = Date()
            let weekStart = calendar.date(from: calendar.dateComponents([.yearForWeekOfYear, .weekOfYear], from: today))!
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            let weekStartStr = formatter.string(from: weekStart)
            _ = formatter.string(from: today) // For future use if needed
            
            // Fetch current weight
            struct WeightRow: Decodable { let weight_kg: Double }
            let weights: [WeightRow] = try await supabase
                .from("weight_entries")
                .select("weight_kg")
                .eq("user_id", value: userId)
                .order("date", ascending: false)
                .limit(2)
                .execute()
                .value
            
            let currentWeight = weights.first?.weight_kg
            let weightChange = weights.count >= 2 ? (weights[0].weight_kg - weights[1].weight_kg) : nil
            
            // Fetch workouts this week
            struct WorkoutRow: Decodable { let id: String }
            let workouts: [WorkoutRow] = try await supabase
                .from("workouts")
                .select("id")
                .eq("user_id", value: userId)
                .gte("started_at", value: weekStartStr)
                .execute()
                .value
            
            // Fetch active split
            struct SplitRow: Decodable { let name: String }
            let splits: [SplitRow] = try await supabase
                .from("gym_splits")
                .select("name")
                .eq("user_id", value: userId)
                .eq("is_active", value: true)
                .limit(1)
                .execute()
                .value
            
            // Fetch nutrition averages (last 7 days)
            struct NutritionRow: Decodable { let calories: Double; let protein: Double }
            let sevenDaysAgo = formatter.string(from: calendar.date(byAdding: .day, value: -7, to: today)!)
            let nutrition: [NutritionRow] = try await supabase
                .from("food_entries")
                .select("calories, protein")
                .eq("user_id", value: userId)
                .gte("date", value: sevenDaysAgo)
                .execute()
                .value
            
            let totalCalories = nutrition.reduce(0) { $0 + $1.calories }
            let totalProtein = nutrition.reduce(0) { $0 + $1.protein }
            let avgCalories = nutrition.isEmpty ? nil : Int(totalCalories / 7)
            let avgProtein = nutrition.isEmpty ? nil : Int(totalProtein / 7)
            
            // Fetch exercise summary (this week)
            struct SetRow: Decodable { let exercise_name: String; let weight_kg: Double }
            let sets: [SetRow] = try await supabase
                .from("workout_sets")
                .select("exercise_name, weight_kg")
                .gte("created_at", value: weekStartStr)
                .execute()
                .value
            
            // Group by exercise
            var exerciseSummary: [String: WeeklyInsightsResponse.ExerciseSummary] = [:]
            for set in sets {
                if let existing = exerciseSummary[set.exercise_name] {
                    exerciseSummary[set.exercise_name] = WeeklyInsightsResponse.ExerciseSummary(
                        sets_logged: existing.sets_logged + 1,
                        max_weight_kg: max(existing.max_weight_kg, set.weight_kg)
                    )
                } else {
                    exerciseSummary[set.exercise_name] = WeeklyInsightsResponse.ExerciseSummary(
                        sets_logged: 1,
                        max_weight_kg: set.weight_kg
                    )
                }
            }
            
            // Fetch cached AI insights from Supabase
            var cachedAIInsights: String? = nil
            var aiAvailable = false
            
            struct AIInsightsCache: Decodable {
                let insights_text: String
                let expires_at: String
            }
            
            do {
                let aiCache: [AIInsightsCache] = try await supabase
                    .from("ai_insights_cache")
                    .select("insights_text, expires_at")
                    .eq("user_id", value: userId)
                    .limit(1)
                    .execute()
                    .value
                
                if let cached = aiCache.first {
                    // Check if not expired
                    let isoFormatter = ISO8601DateFormatter()
                    isoFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
                    
                    if let expiresAt = isoFormatter.date(from: cached.expires_at) ?? ISO8601DateFormatter().date(from: cached.expires_at) {
                        if expiresAt > Date() {
                            cachedAIInsights = cached.insights_text
                            aiAvailable = true
                        }
                    }
                }
            } catch {
                print("ℹ️ No cached AI insights: \(error.localizedDescription)")
            }
            
            // Build response
            let stats = WeeklyInsightsResponse.InsightsStats(
                current_weight_kg: currentWeight,
                weight_change_kg: weightChange,
                estimated_tdee: nil,
                avg_daily_calories: avgCalories,
                avg_daily_protein_g: avgProtein,
                workouts_completed: workouts.count,
                active_split: splits.first?.name
            )
            
            insights = WeeklyInsightsResponse(
                success: true,
                stats: stats,
                exercise_summary: exerciseSummary.isEmpty ? nil : exerciseSummary,
                ai_insights: cachedAIInsights,
                ai_available: aiAvailable
            )
            
        } catch {
            print("❌ Error fetching insights: \(error)")
            insightsError = "Failed to load insights"
        }
    }
    
    private func fetchWeightEntries(userId: String) async {
        do {
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            let startDate = Calendar.current.date(byAdding: .day, value: -timeRange, to: Date())!
            let startDateStr = formatter.string(from: startDate)
            
            let entries: [WeightEntry] = try await supabase
                .from("weight_entries")
                .select()
                .eq("user_id", value: userId)
                .gte("date", value: startDateStr)
                .order("date", ascending: true)
                .execute()
                .value
            
            weightEntries = entries.map { WeightTrendEntry(date: $0.date, weightKg: $0.weightKg) }
            
            if let first = weightEntries.first, let last = weightEntries.last {
                weightChange = last.weightKg - first.weightKg
            }
        } catch {
            print("❌ Error fetching weight: \(error)")
        }
    }
    
    private func fetchPersonalRecords(userId: String) async {
        do {
            let prs: [PersonalRecord] = try await supabase
                .from("personal_records")
                .select()
                .eq("user_id", value: userId)
                .order("date", ascending: false)
                .execute()
                .value
            
            personalRecords = prs
        } catch {
            print("❌ Error fetching PRs: \(error)")
        }
    }
    
    private func fetchLiftProgress(userId: String) async {
        do {
            // First get user's workout IDs
            struct WorkoutId: Decodable { let id: String }
            let workouts: [WorkoutId] = try await supabase
                .from("workouts")
                .select("id")
                .eq("user_id", value: userId)
                .execute()
                .value
            
            let workoutIds = workouts.map { $0.id }
            guard !workoutIds.isEmpty else {
                liftProgress = [:]
                return
            }
            
            // Then get sets for those workouts
            struct SetData: Decodable {
                let exercise_name: String
                let weight_kg: Double
                let reps: Int
                let created_at: String?
            }
            
            let sets: [SetData] = try await supabase
                .from("workout_sets")
                .select("exercise_name, weight_kg, reps, created_at")
                .in("workout_id", values: workoutIds)
                .order("created_at", ascending: true)
                .execute()
                .value
            
            // Group by exercise name
            var progress: [String: [LiftDataPoint]] = [:]
            let isoFormatter = ISO8601DateFormatter()
            
            for set in sets {
                guard let dateStr = set.created_at,
                      let date = isoFormatter.date(from: dateStr) else { continue }
                
                let point = LiftDataPoint(date: date, weight: set.weight_kg, reps: set.reps)
                
                if progress[set.exercise_name] == nil {
                    progress[set.exercise_name] = []
                }
                progress[set.exercise_name]?.append(point)
            }
            
            // Keep only exercises with multiple data points
            liftProgress = progress.filter { $0.value.count >= 2 }
            
        } catch {
            print("❌ Error fetching lift progress: \(error)")
            // Fallback to personal records approach
            await fetchLiftProgressSimple(userId: userId)
        }
    }
    
    private func fetchLiftProgressSimple(userId: String) async {
        // Simpler approach - get data from personal_records over time
        do {
            struct PRHistory: Decodable {
                let exercise_name: String
                let weight_kg: Double
                let reps: Int
                let date: String?  // Use 'date' not 'achieved_at'
            }
            
            let history: [PRHistory] = try await supabase
                .from("personal_records")
                .select("exercise_name, weight_kg, reps, date")
                .eq("user_id", value: userId)
                .order("date", ascending: true)
                .execute()
                .value
            
            var progress: [String: [LiftDataPoint]] = [:]
            let dateFormatter = DateFormatter()
            dateFormatter.dateFormat = "yyyy-MM-dd"
            
            for record in history {
                guard let dateStr = record.date,
                      let date = dateFormatter.date(from: dateStr) else { continue }
                
                let point = LiftDataPoint(date: date, weight: record.weight_kg, reps: record.reps)
                
                if progress[record.exercise_name] == nil {
                    progress[record.exercise_name] = []
                }
                progress[record.exercise_name]?.append(point)
            }
            
            liftProgress = progress
        } catch {
            print("❌ Error fetching lift progress (simple): \(error)")
        }
    }
}
