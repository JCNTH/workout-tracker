import SwiftUI

struct ProfileView: View {
    @EnvironmentObject var authViewModel: AuthViewModel
    @AppStorage("userTheme") private var userTheme: String = "system"
    
    @State private var calorieGoal = "2650"
    @State private var proteinGoal = "180"
    @State private var carbsGoal = "300"
    @State private var fatGoal = "80"
    @State private var showingSignOut = false
    @State private var showingSaved = false
    
    var body: some View {
        NavigationStack {
            Form {
                // Account Section
                Section("Account") {
                    HStack {
                        // Profile Picture
                        if let avatarURL = authViewModel.currentUserAvatarURL {
                            AsyncImage(url: avatarURL) { image in
                                image
                                    .resizable()
                                    .aspectRatio(contentMode: .fill)
                            } placeholder: {
                                ZStack {
                                    Circle()
                                        .fill(Color(red: 27/255, green: 122/255, blue: 76/255).opacity(0.15))
                                    Text(getInitials())
                                        .font(.title3)
                                        .fontWeight(.semibold)
                                        .foregroundStyle(Color(red: 27/255, green: 122/255, blue: 76/255))
                                }
                            }
                            .frame(width: 50, height: 50)
                            .clipShape(Circle())
                        } else {
                            ZStack {
                                Circle()
                                    .fill(Color(red: 27/255, green: 122/255, blue: 76/255).opacity(0.15))
                                    .frame(width: 50, height: 50)
                                
                                Text(getInitials())
                                    .font(.title3)
                                    .fontWeight(.semibold)
                                    .foregroundStyle(Color(red: 27/255, green: 122/255, blue: 76/255))
                            }
                        }
                        
                        VStack(alignment: .leading, spacing: 2) {
                            Text(authViewModel.currentUserName ?? authViewModel.currentUserEmail ?? "User")
                                .font(.subheadline)
                                .fontWeight(.medium)
                            if authViewModel.currentUserName != nil {
                                Text(authViewModel.currentUserEmail ?? "")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            Text("pulse member")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                        .padding(.leading, 8)
                    }
                    .padding(.vertical, 4)
                }
                
                // Appearance Section
                Section {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("Theme")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                        
                        HStack(spacing: 12) {
                            ThemeButton(
                                title: "Light",
                                icon: "sun.max.fill",
                                isSelected: userTheme == "light"
                            ) {
                                userTheme = "light"
                                updateThemePreference("light")
                            }
                            
                            ThemeButton(
                                title: "Dark",
                                icon: "moon.fill",
                                isSelected: userTheme == "dark"
                            ) {
                                userTheme = "dark"
                                updateThemePreference("dark")
                            }
                            
                            ThemeButton(
                                title: "System",
                                icon: "gear",
                                isSelected: userTheme == "system"
                            ) {
                                userTheme = "system"
                                updateThemePreference("system")
                            }
                        }
                    }
                    .padding(.vertical, 4)
                } header: {
                    Text("Appearance")
                }
                
                // Daily Goals Section
                Section {
                    GoalRow(label: "Calories", value: $calorieGoal, unit: "kcal")
                    GoalRow(label: "Protein", value: $proteinGoal, unit: "g")
                    GoalRow(label: "Carbs", value: $carbsGoal, unit: "g")
                    GoalRow(label: "Fat", value: $fatGoal, unit: "g")
                    
                    Button {
                        Task { 
                            await saveGoals()
                            showingSaved = true
                            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                                showingSaved = false
                            }
                        }
                    } label: {
                        HStack {
                            Text(showingSaved ? "Saved!" : "Save Goals")
                            if showingSaved {
                                Image(systemName: "checkmark.circle.fill")
                                    .foregroundStyle(.green)
                            }
                        }
                    }
                } header: {
                    Text("Daily Goals")
                }
                
                // HealthKit Section
                Section {
                    NavigationLink {
                        HealthKitSettingsView()
                    } label: {
                        HStack {
                            Image(systemName: "heart.fill")
                                .foregroundStyle(.red)
                            Text("HealthKit")
                        }
                    }
                } header: {
                    Text("Integrations")
                }
                
                // Sign Out Section
                Section {
                    Button("Sign Out", role: .destructive) {
                        showingSignOut = true
                    }
                }
            }
            .navigationTitle("Profile")
            .confirmationDialog("Sign out?", isPresented: $showingSignOut) {
                Button("Sign Out", role: .destructive) {
                    Task { await authViewModel.signOut() }
                }
            }
        }
        .task {
            await loadGoals()
            await loadThemePreference()
        }
    }
    
    private func getInitials() -> String {
        guard let email = authViewModel.currentUserEmail else { return "?" }
        let parts = email.split(separator: "@").first?.split(separator: ".")
        let initials = parts?.compactMap { $0.first }.map(String.init).joined()
        return (initials ?? "?").uppercased().prefix(2).description
    }
    
    private func loadGoals() async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            struct Goals: Decodable {
                let calories: Double
                let protein: Double
                let carbs: Double
                let fat: Double
            }
            
            let goals: [Goals] = try await supabase
                .from("nutrition_goals")
                .select()
                .eq("user_id", value: session.user.id.uuidString)
                .limit(1)
                .execute()
                .value
            
            if let goal = goals.first {
                calorieGoal = String(Int(goal.calories))
                proteinGoal = String(Int(goal.protein))
                carbsGoal = String(Int(goal.carbs))
                fatGoal = String(Int(goal.fat))
            }
        } catch {
            print("❌ Error loading goals: \(error)")
        }
    }
    
    private func saveGoals() async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            struct GoalsUpsert: Encodable {
                let user_id: String
                let calories: Double
                let protein: Double
                let carbs: Double
                let fat: Double
            }
            
            try await supabase
                .from("nutrition_goals")
                .upsert(GoalsUpsert(
                    user_id: session.user.id.uuidString,
                    calories: Double(calorieGoal) ?? 2650,
                    protein: Double(proteinGoal) ?? 180,
                    carbs: Double(carbsGoal) ?? 300,
                    fat: Double(fatGoal) ?? 80
                ))
                .execute()
            
            HapticManager.shared.notification(type: .success)
        } catch {
            print("❌ Error saving goals: \(error)")
        }
    }
    
    private func loadThemePreference() async {
        guard let session = try? await supabase.auth.session else { return }
        
        do {
            struct ThemePref: Decodable {
                let theme_preference: String?
            }
            
            let result: [ThemePref] = try await supabase
                .from("profiles")
                .select("theme_preference")
                .eq("id", value: session.user.id.uuidString)
                .limit(1)
                .execute()
                .value
            
            if let pref = result.first?.theme_preference {
                userTheme = pref
            }
        } catch {
            print("❌ Error loading theme: \(error)")
        }
    }
    
    private func updateThemePreference(_ theme: String) {
        HapticManager.shared.impact(style: .light)
        
        Task {
            guard let session = try? await supabase.auth.session else { return }
            
            try? await supabase
                .from("profiles")
                .update(["theme_preference": theme])
                .eq("id", value: session.user.id.uuidString)
                .execute()
        }
    }
}

// MARK: - Theme Button
struct ThemeButton: View {
    let title: String
    let icon: String
    let isSelected: Bool
    let action: () -> Void
    
    var body: some View {
        Button(action: action) {
            VStack(spacing: 8) {
                Image(systemName: icon)
                    .font(.title3)
                Text(title)
                    .font(.caption)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .background(isSelected ? Color(red: 27/255, green: 122/255, blue: 76/255).opacity(0.15) : Color(.systemGray6))
            .foregroundStyle(isSelected ? Color(red: 27/255, green: 122/255, blue: 76/255) : .primary)
            .cornerRadius(12)
            .overlay(
                RoundedRectangle(cornerRadius: 12)
                    .stroke(isSelected ? Color(red: 27/255, green: 122/255, blue: 76/255) : Color.clear, lineWidth: 2)
            )
        }
        .buttonStyle(.plain)
    }
}

// MARK: - Goal Row
struct GoalRow: View {
    let label: String
    @Binding var value: String
    let unit: String
    
    var body: some View {
        HStack {
            Text(label)
            Spacer()
            TextField("", text: $value)
                .keyboardType(.numberPad)
                .multilineTextAlignment(.trailing)
                .frame(width: 60)
            Text(unit)
                .foregroundStyle(.secondary)
                .frame(width: 40, alignment: .leading)
        }
    }
}

#Preview {
    ProfileView()
        .environmentObject(AuthViewModel())
}
