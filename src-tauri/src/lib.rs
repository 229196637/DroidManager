pub mod commands;
pub mod database;
pub mod managers;
pub mod models;
pub mod parsers;
pub mod services;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Initialize database
    if let Err(e) = database::init_database() {
        eprintln!("Failed to initialize database: {}", e);
    }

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
            commands::models::get_droid_models,
            commands::models::save_model,
            commands::models::delete_model,
            commands::models::test_model_connection,
            commands::models::get_default_model_settings,
            commands::models::save_default_model_settings,
            // settings
            commands::settings::get_settings,
            commands::settings::save_settings,
            // scanner
            commands::scanner::scan_all_configs,
            commands::scanner::scan_project_configs,
            commands::scanner::get_cached_skills,
            commands::scanner::get_cached_droids,
            commands::scanner::get_cached_skills_by_source,
            commands::scanner::get_cached_droids_by_source,
            // converter
            commands::converter::export_skill,
            commands::converter::export_droid,
            commands::converter::batch_export_all_skills,
            commands::converter::batch_export_all_droids,
            commands::converter::get_available_cli_tools,
            // installer
            commands::installer::get_installer_system_info,
            commands::installer::check_installed_cli_tools,
            commands::installer::get_available_package_managers,
            commands::installer::install_factory_cli,
            commands::installer::update_factory_cli,
            // similarity
            commands::similarity::find_similar_skills,
            commands::similarity::find_similar_droids,
            commands::similarity::check_skill_name_conflicts,
            commands::similarity::check_droid_name_conflicts,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
