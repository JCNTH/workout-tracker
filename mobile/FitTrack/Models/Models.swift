import Foundation

// MARK: - Weight
struct WeightEntry: Codable, Identifiable {
    let id: String
    let userId: String
    let date: String
    let weightKg: Double
    let source: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case userId = "user_id"
        case date
        case weightKg = "weight_kg"
        case source
    }
}

struct WeightTrendEntry: Codable {
    let date: String
    let weightKg: Double
    
    enum CodingKeys: String, CodingKey {
        case date
        case weightKg = "weight_kg"
    }
}

// MARK: - Workouts
struct Workout: Codable, Identifiable {
    let id: String
    let userId: String?
    let name: String?
    let startedAt: String?
    let endedAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case userId = "user_id"
        case name
        case startedAt = "started_at"
        case endedAt = "ended_at"
    }
}

struct WorkoutSet: Codable, Identifiable {
    let id: String
    let workoutId: String
    let exerciseId: String
    let setNumber: Int
    let weightKg: Double
    let reps: Int
    let isWarmup: Bool
    
    enum CodingKeys: String, CodingKey {
        case id
        case workoutId = "workout_id"
        case exerciseId = "exercise_id"
        case setNumber = "set_number"
        case weightKg = "weight_kg"
        case reps
        case isWarmup = "is_warmup"
    }
}

// MARK: - Personal Records
struct PersonalRecord: Codable, Identifiable {
    let id: String
    let exerciseName: String
    let weightKg: Double
    let reps: Int
    let recordDate: String?  // Maps to 'date' column in DB
    
    var formattedDate: String {
        guard let dateStr = recordDate else { return "" }
        
        // Try parsing as date only (yyyy-MM-dd)
        let dateOnlyFormatter = DateFormatter()
        dateOnlyFormatter.dateFormat = "yyyy-MM-dd"
        if let date = dateOnlyFormatter.date(from: dateStr) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        
        // Try parsing as ISO8601
        if let date = ISO8601DateFormatter().date(from: dateStr) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        
        return dateStr
    }
    
    enum CodingKeys: String, CodingKey {
        case id
        case exerciseName = "exercise_name"
        case weightKg = "weight_kg"
        case reps
        case recordDate = "date"
    }
}

// MARK: - Profile
struct Profile: Codable {
    let id: String
    let username: String?
    let fullName: String?
    let avatarURL: String?
    let website: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case username
        case fullName = "full_name"
        case avatarURL = "avatar_url"
        case website
    }
}

struct ProfileUpdate: Codable {
    let username: String?
    let fullName: String?
    let website: String?
    let avatarURL: String?
    
    enum CodingKeys: String, CodingKey {
        case username
        case fullName = "full_name"
        case website
        case avatarURL = "avatar_url"
    }
}

// MARK: - Avatar Image Helper
import SwiftUI

struct AvatarImage: Transferable {
    let image: Image
    let data: Data
    
    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(importedContentType: .image) { data in
            guard let uiImage = UIImage(data: data) else {
                throw TransferError.importFailed
            }
            let image = Image(uiImage: uiImage)
            return AvatarImage(image: image, data: data)
        }
    }
    
    init(data: Data) {
        self.data = data
        self.image = Image(uiImage: UIImage(data: data) ?? UIImage())
    }
    
    init(image: Image, data: Data) {
        self.image = image
        self.data = data
    }
}

enum TransferError: Error {
    case importFailed
}

// MARK: - Weight Entry Create
struct WeightEntryCreate: Codable {
    let weightKg: Double
    let date: String
    let source: String
    let notes: String?
    
    enum CodingKeys: String, CodingKey {
        case weightKg = "weight_kg"
        case date
        case source
        case notes
    }
}

// MARK: - Food Entry
struct FoodEntry: Codable, Identifiable {
    let id: String
    let foodName: String
    let calories: Double
    let protein: Double
    let carbs: Double
    let fat: Double
    
    enum CodingKeys: String, CodingKey {
        case id
        case foodName = "food_name"
        case calories, protein, carbs, fat
    }
}

// MARK: - Food Search Result
struct FoodSearchResult: Codable, Identifiable {
    let id: String
    let name: String
    let brand: String?
    let servingSize: Double
    let servingUnit: String
    let calories: Double
    let protein: Double
    let carbs: Double
    let fat: Double
    
    enum CodingKeys: String, CodingKey {
        case id, name, brand
        case servingSize = "serving_size"
        case servingUnit = "serving_unit"
        case calories, protein, carbs, fat
    }
}
