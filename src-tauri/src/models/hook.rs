use serde::{Deserialize, Deserializer, Serialize, Serializer};

/// Represents a single hook command to execute.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HookCommand {
    /// The type of hook, currently always "command"
    #[serde(rename = "type")]
    pub hook_type: String,

    /// The command to execute
    pub command: String,

    /// Optional timeout in seconds
    #[serde(skip_serializing_if = "Option::is_none")]
    pub timeout: Option<u64>,
}

/// A matcher that determines which tool/event triggers the hooks.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HookMatcher {
    /// Regex pattern to match tool names, or None to match all
    #[serde(skip_serializing_if = "Option::is_none")]
    pub matcher: Option<String>,

    /// List of hook commands to execute when matched
    pub hooks: Vec<HookCommand>,
}

/// Complete hooks configuration mapping event names to their matchers.
///
/// The JSON format uses PascalCase event names:
/// ```json
/// {
///   "PreToolUse": [...],
///   "PostToolUse": [...],
///   "Notification": [...],
///   ...
/// }
/// ```
#[derive(Debug, Clone, Default)]
pub struct HooksConfig {
    pub pre_tool_use: Vec<HookMatcher>,
    pub post_tool_use: Vec<HookMatcher>,
    pub notification: Vec<HookMatcher>,
    pub user_prompt_submit: Vec<HookMatcher>,
    pub stop: Vec<HookMatcher>,
    pub subagent_stop: Vec<HookMatcher>,
    pub pre_compact: Vec<HookMatcher>,
    pub session_start: Vec<HookMatcher>,
    pub session_end: Vec<HookMatcher>,
}

/// Internal helper for serde: maps PascalCase JSON keys to struct fields.
#[derive(Serialize, Deserialize)]
struct HooksConfigHelper {
    #[serde(rename = "PreToolUse", default, skip_serializing_if = "Vec::is_empty")]
    pre_tool_use: Vec<HookMatcher>,

    #[serde(rename = "PostToolUse", default, skip_serializing_if = "Vec::is_empty")]
    post_tool_use: Vec<HookMatcher>,

    #[serde(rename = "Notification", default, skip_serializing_if = "Vec::is_empty")]
    notification: Vec<HookMatcher>,

    #[serde(rename = "UserPromptSubmit", default, skip_serializing_if = "Vec::is_empty")]
    user_prompt_submit: Vec<HookMatcher>,

    #[serde(rename = "Stop", default, skip_serializing_if = "Vec::is_empty")]
    stop: Vec<HookMatcher>,

    #[serde(rename = "SubagentStop", default, skip_serializing_if = "Vec::is_empty")]
    subagent_stop: Vec<HookMatcher>,

    #[serde(rename = "PreCompact", default, skip_serializing_if = "Vec::is_empty")]
    pre_compact: Vec<HookMatcher>,

    #[serde(rename = "SessionStart", default, skip_serializing_if = "Vec::is_empty")]
    session_start: Vec<HookMatcher>,

    #[serde(rename = "SessionEnd", default, skip_serializing_if = "Vec::is_empty")]
    session_end: Vec<HookMatcher>,
}

impl Serialize for HooksConfig {
    fn serialize<S>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error>
    where
        S: Serializer,
    {
        let helper = HooksConfigHelper {
            pre_tool_use: self.pre_tool_use.clone(),
            post_tool_use: self.post_tool_use.clone(),
            notification: self.notification.clone(),
            user_prompt_submit: self.user_prompt_submit.clone(),
            stop: self.stop.clone(),
            subagent_stop: self.subagent_stop.clone(),
            pre_compact: self.pre_compact.clone(),
            session_start: self.session_start.clone(),
            session_end: self.session_end.clone(),
        };
        helper.serialize(serializer)
    }
}

impl<'de> Deserialize<'de> for HooksConfig {
    fn deserialize<D>(deserializer: D) -> std::result::Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        let helper = HooksConfigHelper::deserialize(deserializer)?;
        Ok(HooksConfig {
            pre_tool_use: helper.pre_tool_use,
            post_tool_use: helper.post_tool_use,
            notification: helper.notification,
            user_prompt_submit: helper.user_prompt_submit,
            stop: helper.stop,
            subagent_stop: helper.subagent_stop,
            pre_compact: helper.pre_compact,
            session_start: helper.session_start,
            session_end: helper.session_end,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hooks_config_roundtrip() {
        let config = HooksConfig {
            pre_tool_use: vec![HookMatcher {
                matcher: Some("Edit|Write".to_string()),
                hooks: vec![HookCommand {
                    hook_type: "command".to_string(),
                    command: "lint-check".to_string(),
                    timeout: Some(60),
                }],
            }],
            post_tool_use: vec![],
            notification: vec![],
            user_prompt_submit: vec![],
            stop: vec![],
            subagent_stop: vec![],
            pre_compact: vec![],
            session_start: vec![],
            session_end: vec![],
        };

        let json = serde_json::to_string_pretty(&config).unwrap();
        assert!(json.contains("PreToolUse"));
        assert!(json.contains("Edit|Write"));
        assert!(json.contains("lint-check"));

        let parsed: HooksConfig = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.pre_tool_use.len(), 1);
        assert_eq!(
            parsed.pre_tool_use[0].matcher,
            Some("Edit|Write".to_string())
        );
        assert_eq!(parsed.pre_tool_use[0].hooks[0].timeout, Some(60));
    }

    #[test]
    fn test_hooks_config_empty_deserialize() {
        let json = "{}";
        let config: HooksConfig = serde_json::from_str(json).unwrap();
        assert!(config.pre_tool_use.is_empty());
        assert!(config.stop.is_empty());
    }

    #[test]
    fn test_hook_command_serde() {
        let cmd = HookCommand {
            hook_type: "command".to_string(),
            command: "echo hello".to_string(),
            timeout: None,
        };
        let json = serde_json::to_string(&cmd).unwrap();
        assert!(json.contains("\"type\":\"command\""));
        assert!(!json.contains("timeout"));
    }
}
