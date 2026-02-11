//! CLI installer service for detecting and installing Factory CLI
//! Supports multiple package managers and installation methods

use anyhow::{Context, Result, bail};
use std::process::Command;

/// Supported package managers
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PackageManager {
    Npm,
    Pnpm,
    Yarn,
    Bun,
    Cargo,
    Brew,
    Scoop,
    Winget,
    Apt,
    Dnf,
    Pacman,
}

impl PackageManager {
    pub fn as_str(&self) -> &'static str {
        match self {
            PackageManager::Npm => "npm",
            PackageManager::Pnpm => "pnpm",
            PackageManager::Yarn => "yarn",
            PackageManager::Bun => "bun",
            PackageManager::Cargo => "cargo",
            PackageManager::Brew => "brew",
            PackageManager::Scoop => "scoop",
            PackageManager::Winget => "winget",
            PackageManager::Apt => "apt",
            PackageManager::Dnf => "dnf",
            PackageManager::Pacman => "pacman",
        }
    }
    
    /// Get the install command for Factory CLI
    pub fn get_install_command(&self) -> Vec<&'static str> {
        match self {
            PackageManager::Npm => vec!["npm", "install", "-g", "@anthropic-ai/claude-code"],
            PackageManager::Pnpm => vec!["pnpm", "add", "-g", "@anthropic-ai/claude-code"],
            PackageManager::Yarn => vec!["yarn", "global", "add", "@anthropic-ai/claude-code"],
            PackageManager::Bun => vec!["bun", "add", "-g", "@anthropic-ai/claude-code"],
            PackageManager::Cargo => vec!["cargo", "install", "claude-code"],
            PackageManager::Brew => vec!["brew", "install", "claude-code"],
            PackageManager::Scoop => vec!["scoop", "install", "claude-code"],
            PackageManager::Winget => vec!["winget", "install", "Anthropic.ClaudeCode"],
            PackageManager::Apt => vec!["apt", "install", "-y", "claude-code"],
            PackageManager::Dnf => vec!["dnf", "install", "-y", "claude-code"],
            PackageManager::Pacman => vec!["pacman", "-S", "--noconfirm", "claude-code"],
        }
    }
}

/// CLI tool information
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CliToolInfo {
    pub name: String,
    pub installed: bool,
    pub version: Option<String>,
    pub path: Option<String>,
}

/// System information for CLI installation
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub os: String,
    pub arch: String,
    pub available_package_managers: Vec<String>,
    pub recommended_package_manager: Option<String>,
    pub cli_tools: Vec<CliToolInfo>,
}

/// Check if a command exists in PATH
fn command_exists(cmd: &str) -> bool {
    #[cfg(target_os = "windows")]
    {
        Command::new("where")
            .arg(cmd)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
    
    #[cfg(not(target_os = "windows"))]
    {
        Command::new("which")
            .arg(cmd)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
}

/// Get version of a CLI tool
fn get_cli_version(cmd: &str) -> Option<String> {
    let output = Command::new(cmd)
        .arg("--version")
        .output()
        .ok()?;
    
    if output.status.success() {
        let version = String::from_utf8_lossy(&output.stdout);
        // Extract version number (usually first line)
        let version = version.lines().next()?.trim().to_string();
        Some(version)
    } else {
        None
    }
}

/// Get path of a CLI tool
fn get_cli_path(cmd: &str) -> Option<String> {
    #[cfg(target_os = "windows")]
    let which_cmd = "where";
    
    #[cfg(not(target_os = "windows"))]
    let which_cmd = "which";
    
    let output = Command::new(which_cmd)
        .arg(cmd)
        .output()
        .ok()?;
    
    if output.status.success() {
        let path = String::from_utf8_lossy(&output.stdout);
        Some(path.lines().next()?.trim().to_string())
    } else {
        None
    }
}

/// Detect available package managers on the system
pub fn detect_package_managers() -> Vec<PackageManager> {
    let mut managers = Vec::new();
    
    // Node.js package managers (most common for Factory CLI)
    if command_exists("npm") {
        managers.push(PackageManager::Npm);
    }
    if command_exists("pnpm") {
        managers.push(PackageManager::Pnpm);
    }
    if command_exists("yarn") {
        managers.push(PackageManager::Yarn);
    }
    if command_exists("bun") {
        managers.push(PackageManager::Bun);
    }
    
    // Rust package manager
    if command_exists("cargo") {
        managers.push(PackageManager::Cargo);
    }
    
    // System package managers
    #[cfg(target_os = "macos")]
    {
        if command_exists("brew") {
            managers.push(PackageManager::Brew);
        }
    }
    
    #[cfg(target_os = "windows")]
    {
        if command_exists("scoop") {
            managers.push(PackageManager::Scoop);
        }
        if command_exists("winget") {
            managers.push(PackageManager::Winget);
        }
    }
    
    #[cfg(target_os = "linux")]
    {
        if command_exists("apt") {
            managers.push(PackageManager::Apt);
        }
        if command_exists("dnf") {
            managers.push(PackageManager::Dnf);
        }
        if command_exists("pacman") {
            managers.push(PackageManager::Pacman);
        }
    }
    
    managers
}

/// Get recommended package manager for the current system
pub fn get_recommended_package_manager() -> Option<PackageManager> {
    let managers = detect_package_managers();
    
    // Prefer npm/pnpm for Factory CLI as it's a Node.js package
    if managers.contains(&PackageManager::Pnpm) {
        return Some(PackageManager::Pnpm);
    }
    if managers.contains(&PackageManager::Npm) {
        return Some(PackageManager::Npm);
    }
    if managers.contains(&PackageManager::Bun) {
        return Some(PackageManager::Bun);
    }
    if managers.contains(&PackageManager::Yarn) {
        return Some(PackageManager::Yarn);
    }
    
    // Fall back to first available
    managers.first().copied()
}

/// Check CLI tool installation status
pub fn check_cli_tools() -> Vec<CliToolInfo> {
    // CLI tools to check: (command_name, display_name)
    // Note: Factory CLI's actual command is "droid", not "factory"
    let tools: Vec<(&str, &str)> = vec![
        ("droid", "factory"),    // Factory CLI - command is "droid", return as "factory" for frontend mapping
        ("claude", "claude"),    // Claude Code
        ("opencode", "opencode"), // OpenCode
    ];
    
    tools.iter().map(|&(cmd, display_name)| {
        let installed = command_exists(cmd);
        CliToolInfo {
            name: display_name.to_string(),
            installed,
            version: if installed { get_cli_version(cmd) } else { None },
            path: if installed { get_cli_path(cmd) } else { None },
        }
    }).collect()
}

/// Get system information for CLI installation
pub fn get_system_info() -> SystemInfo {
    let os = std::env::consts::OS.to_string();
    let arch = std::env::consts::ARCH.to_string();
    let managers = detect_package_managers();
    let recommended = get_recommended_package_manager();
    let cli_tools = check_cli_tools();
    
    SystemInfo {
        os,
        arch,
        available_package_managers: managers.iter().map(|m| m.as_str().to_string()).collect(),
        recommended_package_manager: recommended.map(|m| m.as_str().to_string()),
        cli_tools,
    }
}

/// Install Factory CLI using specified package manager
pub fn install_cli(package_manager: PackageManager) -> Result<String> {
    let cmd_parts = package_manager.get_install_command();
    
    if cmd_parts.is_empty() {
        bail!("No install command for package manager: {:?}", package_manager);
    }
    
    let program = cmd_parts[0];
    let args = &cmd_parts[1..];
    
    let output = Command::new(program)
        .args(args)
        .output()
        .with_context(|| format!("Failed to run {} install command", package_manager.as_str()))?;
    
    if output.status.success() {
        let stdout = String::from_utf8_lossy(&output.stdout);
        Ok(format!("Successfully installed Factory CLI.\n{}", stdout))
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        bail!("Installation failed: {}", stderr)
    }
}

/// Update Factory CLI using specified package manager
pub fn update_cli(package_manager: PackageManager) -> Result<String> {
    let update_cmd = match package_manager {
        PackageManager::Npm => vec!["npm", "update", "-g", "@anthropic-ai/claude-code"],
        PackageManager::Pnpm => vec!["pnpm", "update", "-g", "@anthropic-ai/claude-code"],
        PackageManager::Yarn => vec!["yarn", "global", "upgrade", "@anthropic-ai/claude-code"],
        PackageManager::Bun => vec!["bun", "update", "-g", "@anthropic-ai/claude-code"],
        PackageManager::Cargo => vec!["cargo", "install", "--force", "claude-code"],
        PackageManager::Brew => vec!["brew", "upgrade", "claude-code"],
        PackageManager::Scoop => vec!["scoop", "update", "claude-code"],
        PackageManager::Winget => vec!["winget", "upgrade", "Anthropic.ClaudeCode"],
        PackageManager::Apt => vec!["apt", "upgrade", "-y", "claude-code"],
        PackageManager::Dnf => vec!["dnf", "upgrade", "-y", "claude-code"],
        PackageManager::Pacman => vec!["pacman", "-Syu", "--noconfirm", "claude-code"],
    };
    
    if update_cmd.is_empty() {
        bail!("No update command for package manager: {:?}", package_manager);
    }
    
    let program = update_cmd[0];
    let args = &update_cmd[1..];
    
    let output = Command::new(program)
        .args(args)
        .output()
        .with_context(|| format!("Failed to run {} update command", package_manager.as_str()))?;
    
    if output.status.success() {
        let stdout = String::from_utf8_lossy(&output.stdout);
        Ok(format!("Successfully updated Factory CLI.\n{}", stdout))
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        bail!("Update failed: {}", stderr)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_package_manager_as_str() {
        assert_eq!(PackageManager::Npm.as_str(), "npm");
        assert_eq!(PackageManager::Pnpm.as_str(), "pnpm");
        assert_eq!(PackageManager::Cargo.as_str(), "cargo");
    }
    
    #[test]
    fn test_get_install_command() {
        let cmd = PackageManager::Npm.get_install_command();
        assert_eq!(cmd[0], "npm");
        assert!(cmd.contains(&"install"));
    }
    
    #[test]
    fn test_detect_package_managers() {
        // This test just ensures the function doesn't panic
        let managers = detect_package_managers();
        // On most dev machines, at least npm should be available
        // but we don't assert this as it depends on the environment
        assert!(managers.len() >= 0);
    }
    
    #[test]
    fn test_get_system_info() {
        let info = get_system_info();
        assert!(!info.os.is_empty());
        assert!(!info.arch.is_empty());
    }
}
