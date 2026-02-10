//! Tauri commands for CLI installation and management

use crate::services::installer::{
    PackageManager, SystemInfo, CliToolInfo,
    get_system_info, check_cli_tools, detect_package_managers,
    install_cli, update_cli,
};

/// Parse package manager string to enum
fn parse_package_manager(pm: &str) -> Result<PackageManager, String> {
    match pm.to_lowercase().as_str() {
        "npm" => Ok(PackageManager::Npm),
        "pnpm" => Ok(PackageManager::Pnpm),
        "yarn" => Ok(PackageManager::Yarn),
        "bun" => Ok(PackageManager::Bun),
        "cargo" => Ok(PackageManager::Cargo),
        "brew" => Ok(PackageManager::Brew),
        "scoop" => Ok(PackageManager::Scoop),
        "winget" => Ok(PackageManager::Winget),
        "apt" => Ok(PackageManager::Apt),
        "dnf" => Ok(PackageManager::Dnf),
        "pacman" => Ok(PackageManager::Pacman),
        _ => Err(format!("Unknown package manager: {}", pm)),
    }
}

/// Get system information including available package managers and CLI tools
#[tauri::command]
pub async fn get_installer_system_info() -> Result<SystemInfo, String> {
    Ok(get_system_info())
}

/// Check which CLI tools are installed
#[tauri::command]
pub async fn check_installed_cli_tools() -> Result<Vec<CliToolInfo>, String> {
    Ok(check_cli_tools())
}

/// Get list of available package managers
#[tauri::command]
pub async fn get_available_package_managers() -> Result<Vec<String>, String> {
    let managers = detect_package_managers();
    Ok(managers.iter().map(|m| m.as_str().to_string()).collect())
}

/// Install Factory CLI using specified package manager
#[tauri::command]
pub async fn install_factory_cli(package_manager: String) -> Result<String, String> {
    let pm = parse_package_manager(&package_manager)?;
    install_cli(pm).map_err(|e| e.to_string())
}

/// Update Factory CLI using specified package manager
#[tauri::command]
pub async fn update_factory_cli(package_manager: String) -> Result<String, String> {
    let pm = parse_package_manager(&package_manager)?;
    update_cli(pm).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_parse_package_manager() {
        assert!(matches!(parse_package_manager("npm"), Ok(PackageManager::Npm)));
        assert!(matches!(parse_package_manager("pnpm"), Ok(PackageManager::Pnpm)));
        assert!(matches!(parse_package_manager("NPM"), Ok(PackageManager::Npm)));
        assert!(parse_package_manager("unknown").is_err());
    }
}
