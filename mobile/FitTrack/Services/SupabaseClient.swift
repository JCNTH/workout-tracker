import Foundation
import Supabase
import Auth

// Supabase client singleton with proper auth configuration
let supabase = SupabaseClient(
    supabaseURL: URL(string: "https://czabjluvisgrbkvxqzjj.supabase.co")!,
    supabaseKey: "sb_publishable_t3IdbAm2BLyvI9y5H4CsDg_Bbw0z_ni",
    options: SupabaseClientOptions(
        auth: SupabaseClientOptions.AuthOptions(
            redirectToURL: URL(string: "pulse://auth-callback"),
            flowType: .pkce
        )
    )
)

