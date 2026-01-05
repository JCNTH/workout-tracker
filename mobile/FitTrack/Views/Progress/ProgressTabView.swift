import SwiftUI
import Charts

struct ProgressTabView: View {
    @StateObject private var viewModel = ProgressViewModel()
    @State private var selectedTab = 0
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                // Tab selector - scrollable for more options
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(ProgressTab.allCases, id: \.self) { tab in
                            Button {
                                withAnimation(.easeInOut(duration: 0.2)) {
                                    selectedTab = tab.rawValue
                                }
                            } label: {
                                Text(tab.title)
                                    .font(.subheadline)
                                    .fontWeight(selectedTab == tab.rawValue ? .semibold : .regular)
                                    .padding(.horizontal, 16)
                                    .padding(.vertical, 8)
                                    .background(selectedTab == tab.rawValue ? Color.pulseGreen : Color(.systemGray6))
                                    .foregroundStyle(selectedTab == tab.rawValue ? .white : .primary)
                                    .cornerRadius(20)
                            }
                        }
                    }
                    .padding(.horizontal)
                    .padding(.vertical, 8)
                }
                
                TabView(selection: $selectedTab) {
                    // Overview/Insights
                    InsightsView(viewModel: viewModel)
                        .tag(0)
                    
                    // Exercise Stats (detailed)
                    ExerciseStatsView()
                        .tag(1)
                    
                    // Program Stats
                    ProgramStatsView()
                        .tag(2)
                    
                    // Body Weight
                    WeightProgressView(viewModel: viewModel)
                        .tag(3)
                    
                    // Personal Records
                    PRListView(viewModel: viewModel)
                        .tag(4)
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
            }
            .navigationTitle("Progress")
            .refreshable {
                await viewModel.fetchData()
            }
        }
        .task {
            await viewModel.fetchData()
        }
    }
}

enum ProgressTab: Int, CaseIterable {
    case insights = 0
    case exercises = 1
    case programs = 2
    case weight = 3
    case prs = 4
    
    var title: String {
        switch self {
        case .insights: return "Overview"
        case .exercises: return "Exercises"
        case .programs: return "Programs"
        case .weight: return "Weight"
        case .prs: return "PRs"
        }
    }
}

// MARK: - Insights View
struct InsightsView: View {
    @ObservedObject var viewModel: ProgressViewModel
    
    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                if viewModel.insightsLoading {
                    ProgressView("Loading insights...")
                        .frame(maxWidth: .infinity, minHeight: 200)
                } else if let error = viewModel.insightsError {
                    ContentUnavailableView(
                        "Couldn't load insights",
                        systemImage: "exclamationmark.triangle",
                        description: Text(error)
                    )
                } else if let insights = viewModel.insights {
                    // Stats Grid
                    if let stats = insights.stats {
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                            if let weight = stats.current_weight_kg {
                                InsightStatCard(
                                    icon: "scalemass.fill",
                                    iconColor: .blue,
                                    title: "Weight",
                                    value: String(format: "%.1f kg", weight),
                                    subtitle: stats.weight_change_kg.map { String(format: "%+.1f kg (2wk)", $0) }
                                )
                            }
                            
                            if let tdee = stats.estimated_tdee {
                                InsightStatCard(
                                    icon: "flame.fill",
                                    iconColor: .orange,
                                    title: "Est. TDEE",
                                    value: "\(tdee)",
                                    subtitle: "cal/day"
                                )
                            }
                            
                            if let calories = stats.avg_daily_calories {
                                InsightStatCard(
                                    icon: "fork.knife",
                                    iconColor: .green,
                                    title: "Avg Intake",
                                    value: "\(calories)",
                                    subtitle: "\(stats.avg_daily_protein_g ?? 0)g protein"
                                )
                            }
                            
                            if let workouts = stats.workouts_completed {
                                InsightStatCard(
                                    icon: "calendar",
                                    iconColor: .pulseGreen,
                                    title: "Workouts",
                                    value: "\(workouts)",
                                    subtitle: "last 2 weeks"
                                )
                            }
                        }
                        .padding(.horizontal)
                    }
                    
                    // AI Insights Card
                    if let aiInsights = insights.ai_insights {
                        VStack(alignment: .leading, spacing: 12) {
                            HStack {
                                Image(systemName: "brain.head.profile")
                                    .foregroundStyle(Color.pulseGreen)
                                Text("AI Coach Insights")
                                    .font(.headline)
                            }
                            
                            Text(aiInsights)
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(16)
                        .padding(.horizontal)
                    } else if !insights.ai_available {
                        VStack(spacing: 12) {
                            Image(systemName: "brain.head.profile")
                                .font(.largeTitle)
                                .foregroundStyle(.secondary)
                            
                            Text("AI Insights")
                                .font(.headline)
                            
                            Text("Visit the web app to generate AI-powered insights. They'll sync here automatically!")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                                .multilineTextAlignment(.center)
                            
                            Text("Insights refresh daily")
                                .font(.caption2)
                                .foregroundStyle(.tertiary)
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(16)
                        .padding(.horizontal)
                    }
                    
                    // Exercise Summary
                    if let exercises = insights.exercise_summary, !exercises.isEmpty {
                        VStack(alignment: .leading, spacing: 12) {
                            HStack {
                                Image(systemName: "dumbbell.fill")
                                    .foregroundStyle(Color.pulseGreen)
                                Text("Recent Exercise Progress")
                                    .font(.headline)
                            }
                            
                            ForEach(Array(exercises.prefix(6)), id: \.key) { name, summary in
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(name)
                                            .font(.subheadline)
                                            .fontWeight(.medium)
                                        Text("\(summary.sets_logged) sets logged")
                                            .font(.caption)
                                            .foregroundStyle(.secondary)
                                    }
                                    
                                    Spacer()
                                    
                                    Text("\(String(format: "%.0f", summary.max_weight_kg)) kg max")
                                        .font(.caption)
                                        .fontWeight(.medium)
                                        .foregroundStyle(Color.pulseGreen)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 5)
                                        .background(Color.pulseGreen.opacity(0.1))
                                        .cornerRadius(8)
                                }
                                .padding(.vertical, 4)
                                
                                if name != exercises.keys.sorted().prefix(6).last {
                                    Divider()
                                }
                            }
                        }
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(16)
                        .padding(.horizontal)
                    }
                } else {
                    ContentUnavailableView(
                        "No data yet",
                        systemImage: "chart.bar.doc.horizontal",
                        description: Text("Start logging workouts and nutrition to see insights")
                    )
                }
            }
            .padding(.vertical)
        }
    }
}

struct InsightStatCard: View {
    let icon: String
    let iconColor: Color
    let title: String
    let value: String
    var subtitle: String?
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.caption)
                    .foregroundStyle(iconColor)
                Text(title)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            
            Text(value)
                .font(.title2)
                .fontWeight(.semibold)
            
            if let subtitle = subtitle {
                Text(subtitle)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(.ultraThinMaterial)
        .cornerRadius(12)
    }
}

// MARK: - Lift Progress View
struct LiftProgressView: View {
    @ObservedObject var viewModel: ProgressViewModel
    
    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                if viewModel.liftProgress.isEmpty {
                    ContentUnavailableView(
                        "No lift data yet",
                        systemImage: "dumbbell",
                        description: Text("Start logging workouts to see your progress")
                    )
                } else {
                    ForEach(viewModel.liftProgress.keys.sorted(), id: \.self) { exercise in
                        if let data = viewModel.liftProgress[exercise], !data.isEmpty {
                            LiftChartCard(exerciseName: exercise, data: data)
                        }
                    }
                }
            }
            .padding()
        }
    }
}

struct LiftChartCard: View {
    let exerciseName: String
    let data: [LiftDataPoint]
    
    var maxWeight: Double {
        data.map { $0.weight }.max() ?? 0
    }
    
    // Safe Y domain to prevent Range errors
    var safeYDomain: ClosedRange<Double> {
        let weights = data.map { $0.weight }
        let minVal = weights.min() ?? 0
        let maxVal = weights.max() ?? 100
        
        if minVal == maxVal {
            return (minVal - 5)...(maxVal + 5)
        }
        let padding = (maxVal - minVal) * 0.1
        return (minVal - padding)...(maxVal + padding)
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(exerciseName)
                    .font(.headline)
                Spacer()
                Text("Best: \(String(format: "%.1f", maxWeight)) kg")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            
            if data.count < 2 {
                VStack(spacing: 8) {
                    Image(systemName: "chart.line.uptrend.xyaxis")
                        .font(.title2)
                        .foregroundStyle(.secondary)
                    Text("Need more data")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .frame(height: 150)
            } else {
                Chart(data) { point in
                    LineMark(
                        x: .value("Date", point.date),
                        y: .value("Weight", point.weight)
                    )
                    .foregroundStyle(Color.pulseGreen)
                    .interpolationMethod(.catmullRom)
                    
                    PointMark(
                        x: .value("Date", point.date),
                        y: .value("Weight", point.weight)
                    )
                    .foregroundStyle(Color.pulseGreen)
                }
                .chartYScale(domain: safeYDomain)
                .frame(height: 150)
                .chartYAxisLabel("kg")
            }
        }
        .padding()
        .background(.ultraThinMaterial)
        .cornerRadius(12)
    }
}

// MARK: - Weight Progress View
struct WeightProgressView: View {
    @ObservedObject var viewModel: ProgressViewModel
    
    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                // Time range picker
                Picker("Range", selection: $viewModel.timeRange) {
                    Text("30 Days").tag(30)
                    Text("90 Days").tag(90)
                    Text("1 Year").tag(365)
                }
                .pickerStyle(.segmented)
                .padding(.horizontal)
                .onChange(of: viewModel.timeRange) { _, _ in
                    Task { await viewModel.fetchData() }
                }
                
                if viewModel.weightEntries.isEmpty {
                    ContentUnavailableView(
                        "No weight data",
                        systemImage: "scalemass",
                        description: Text("Start logging your body weight")
                    )
                } else {
                    // Stats
                    HStack(spacing: 20) {
                        StatBox(
                            title: "Current",
                            value: viewModel.weightEntries.last.map { String(format: "%.1f kg", $0.weightKg) } ?? "--"
                        )
                        StatBox(
                            title: "Change",
                            value: String(format: "%+.1f kg", viewModel.weightChange),
                            color: viewModel.weightChange < 0 ? .green : .orange
                        )
                    }
                    .padding(.horizontal)
                    
                    // Chart - need at least 2 points to avoid Range errors
                    if viewModel.weightEntries.count < 2 {
                        VStack(spacing: 8) {
                            Image(systemName: "chart.line.uptrend.xyaxis")
                                .font(.largeTitle)
                                .foregroundStyle(.secondary)
                            Text("Need more weight entries for chart")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                            if let entry = viewModel.weightEntries.first {
                                Text("Current: \(String(format: "%.1f", entry.weightKg)) kg")
                                    .font(.subheadline)
                                    .fontWeight(.medium)
                            }
                        }
                        .frame(height: 200)
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(12)
                        .padding(.horizontal)
                    } else {
                        let weights = viewModel.weightEntries.map { $0.weightKg }
                        let minW = weights.min() ?? 0
                        let maxW = weights.max() ?? 100
                        let chartDomain: ClosedRange<Double> = minW == maxW 
                            ? (minW - 5)...(maxW + 5) 
                            : (minW - (maxW - minW) * 0.1)...(maxW + (maxW - minW) * 0.1)
                        
                        Chart(viewModel.weightEntries, id: \.date) { entry in
                            LineMark(
                                x: .value("Date", ISO8601DateFormatter().date(from: entry.date) ?? Date()),
                                y: .value("Weight", entry.weightKg)
                            )
                            .foregroundStyle(Color.pulseGreen)
                            .interpolationMethod(.catmullRom)
                        }
                        .chartYScale(domain: chartDomain)
                        .frame(height: 200)
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(12)
                        .padding(.horizontal)
                    }
                }
            }
            .padding(.vertical)
        }
    }
}

struct StatBox: View {
    let title: String
    let value: String
    var color: Color = .primary
    
    var body: some View {
        VStack(spacing: 4) {
            Text(title)
                .font(.caption)
                .foregroundStyle(.secondary)
            Text(value)
                .font(.title2)
                .fontWeight(.semibold)
                .foregroundStyle(color)
        }
        .frame(maxWidth: .infinity)
        .padding()
        .background(.ultraThinMaterial)
        .cornerRadius(12)
    }
}

// MARK: - PR List View
struct PRListView: View {
    @ObservedObject var viewModel: ProgressViewModel
    
    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                if viewModel.personalRecords.isEmpty {
                    ContentUnavailableView(
                        "No PRs yet",
                        systemImage: "trophy",
                        description: Text("Hit new personal records to see them here")
                    )
                } else {
                    ForEach(viewModel.personalRecords) { pr in
                        HStack {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(pr.exerciseName)
                                    .font(.headline)
                                Text(pr.formattedDate)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            
                            Spacer()
                            
                            VStack(alignment: .trailing, spacing: 4) {
                                Text("\(String(format: "%.1f", pr.weightKg)) kg")
                                    .font(.title3)
                                    .fontWeight(.semibold)
                                Text("× \(pr.reps) reps")
                                    .font(.subheadline)
                                    .foregroundStyle(.secondary)
                            }
                            
                            Image(systemName: "trophy.fill")
                                .foregroundStyle(.yellow)
                                .font(.title2)
                        }
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(12)
                    }
                }
            }
            .padding()
        }
    }
}

// MARK: - Data Models
struct LiftDataPoint: Identifiable {
    let id = UUID()
    let date: Date
    let weight: Double
    let reps: Int
}

#Preview {
    ProgressTabView()
}
