import SwiftUI

struct MainTabView: View {
    @EnvironmentObject var authViewModel: AuthViewModel
    @State private var selectedTab = 0
    
    var body: some View {
        TabView(selection: $selectedTab) {
            TodayView()
                .tabItem {
                    Label("Today", systemImage: "calendar")
                }
                .tag(0)
            
            HistoryView()
                .tabItem {
                    Label("History", systemImage: "clock.arrow.circlepath")
                }
                .tag(1)
            
            ProgressTabView()
                .tabItem {
                    Label("Progress", systemImage: "chart.line.uptrend.xyaxis")
                }
                .tag(2)
            
            SplitManagerView()
                .tabItem {
                    Label("Program", systemImage: "list.bullet.rectangle")
                }
                .tag(3)
            
            ProfileView()
                .tabItem {
                    Label("Profile", systemImage: "person.crop.circle")
                }
                .tag(4)
        }
        .tint(.pulseGreen)
    }
}

// Define the app's primary green color
extension Color {
    static let pulseGreen = Color(red: 27/255, green: 122/255, blue: 76/255)
}

#Preview {
    MainTabView()
        .environmentObject(AuthViewModel())
}
