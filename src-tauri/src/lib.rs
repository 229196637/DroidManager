pub mod commands;
pub mod managers;
pub mod models;
pub mod parsers;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            // projects
            commands::projects::list_projects,
            commands::projects::add_project,
            commands::projects::remove_project,
            commands::projects::scan_workspace,
            // droids
            commands::droids::list_droids,
            commands::droids::get_droid,
            commands::droids::save_droid,
            commands::droids::delete_droid,
            // skills
            commands::skills::list_skills,
            commands::skills::get_skill,
            commands::skills::save_skill,
            commands::skills::delete_skill,
            commands::skills::list_skill_files,
            commands::skills::save_skill_file,
            // commands
            commands::slash_commands::list_commands,
            commands::slash_commands::get_command,
            commands::slash_commands::save_command,
            commands::slash_commands::delete_command,
            // hooks
            commands::hooks::get_hooks,
            commands::hooks::save_hooks,
            commands::hooks::get_hooks_disabled,
            commands::hooks::set_hooks_disabled,
            // agents
            commands::agents::list_agents_files,
            commands::agents::get_agents_content,
            commands::agents::save_agents_content,
            // models
            commands::models::list_models,
            commands::models::save_model,
            commands::models::delete_model,
            commands::models::test_model_connection,
            commands::models::get_default_model_settings,
            commands::models::save_default_model_settings,
            // settings
            commands::settings::get_settings,
            commands::settings::save_settings,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
