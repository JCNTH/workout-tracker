import SwiftUI

struct HealthKitSettingsView: View {
    @StateObject private var healthKitService = HealthKitService.shared
    @Environment(\.dismiss) var dismiss
    
    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Image(systemName: "heart.fill")
                                .foregroundStyle(.red)
                                .font(.title)
                            
                            Text("Apple Health")
                                .font(.headline)
                        }
                        
                        Text("Sync your weight data with Apple Health to import from MacroFactor and other apps.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.vertical, 8)
                }
                
                Section("Permissions") {
                    HStack {
                        Label("Weight", systemImage: "scalemass.fill")
                        Spacer()
                        if healthKitService.isAuthorized {
                            Image(systemName: "checkmark.circle.fill")
                                .foregroundStyle(.green)
                        } else {
                            Text("Not Granted")
                                .foregroundStyle(.secondary)
                        }
                    }
                }
                
                Section {
                    if healthKitService.isAuthorized {
                        Button(action: syncWeight) {
                            HStack {
                                Label("Sync Weight Now", systemImage: "arrow.triangle.2.circlepath")
                                
                                Spacer()
                                
                                if healthKitService.isSyncing {
                                    ProgressView()
                                }
                            }
                        }
                        .disabled(healthKitService.isSyncing)
                        
                        if let lastSync = healthKitService.lastSyncDate {
                            HStack {
                                Text("Last Sync")
                                Spacer()
                                Text(lastSync, style: .relative)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    } else {
                        Button("Enable HealthKit") {
                            Task {
                                await healthKitService.requestAuthorization()
                            }
                        }
                    }
                }
                
                if let error = healthKitService.error {
                    Section {
                        Text(error)
                            .foregroundStyle(.red)
                    }
                }
            }
            .navigationTitle("Apple Health")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
    
    func syncWeight() {
        Task {
            await healthKitService.syncWeightFromHealthKit()
        }
    }
}

#Preview {
    HealthKitSettingsView()
}

