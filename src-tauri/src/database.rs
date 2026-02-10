//! Database module for SQLite storage
//! Handles skill/droid caching and other persistent data

use anyhow::{Context, Result};
use rusqlite::{Connection, params};
use std::path::PathBuf;
use std::sync::Mutex;
use once_cell::sync::Lazy;

/// Global database connection (thread-safe)
static DB: Lazy<Mutex<Option<Connection>>> = Lazy::new(|| Mutex::new(None));

/// Get the database file path
fn get_db_path() -> PathBuf {
    let base = dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."));
    base.join("DroidManager").join("cache.db")
}

/// Initialize the database connection and create tables
pub fn init_database() -> Result<()> {
    let db_path = get_db_path();
    
    // Create parent directory if needed
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent)
            .context("Failed to create database directory")?;
    }
    
    let conn = Connection::open(&db_path)
        .context("Failed to open database")?;
    
    // Create tables
    conn.execute_batch(
        r#"
        -- Skill cache table
        CREATE TABLE IF NOT EXISTS skill_cache (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            source TEXT NOT NULL,
            scope_type TEXT NOT NULL,
            scope_path TEXT,
            dir_path TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            last_scanned TEXT NOT NULL
        );
        
        -- Droid cache table
        CREATE TABLE IF NOT EXISTS droid_cache (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            model TEXT NOT NULL,
            source TEXT NOT NULL,
            scope_type TEXT NOT NULL,
            scope_path TEXT,
            file_path TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            last_scanned TEXT NOT NULL
        );
        
        -- Scan history table
        CREATE TABLE IF NOT EXISTS scan_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scan_type TEXT NOT NULL,
            started_at TEXT NOT NULL,
            completed_at TEXT,
            items_found INTEGER DEFAULT 0,
            status TEXT DEFAULT 'running'
        );
        
        -- Create indexes
        CREATE INDEX IF NOT EXISTS idx_skill_source ON skill_cache(source);
        CREATE INDEX IF NOT EXISTS idx_skill_scope ON skill_cache(scope_type, scope_path);
        CREATE INDEX IF NOT EXISTS idx_droid_source ON droid_cache(source);
        CREATE INDEX IF NOT EXISTS idx_droid_scope ON droid_cache(scope_type, scope_path);
        "#
    ).context("Failed to create database tables")?;
    
    // Store connection
    let mut db = DB.lock().unwrap();
    *db = Some(conn);
    
    log::info!("Database initialized at {:?}", db_path);
    Ok(())
}

/// Get a reference to the database connection
pub fn get_connection() -> Result<std::sync::MutexGuard<'static, Option<Connection>>> {
    Ok(DB.lock().unwrap())
}

/// Skill cache entry
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CachedSkill {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub source: String,
    pub scope_type: String,
    pub scope_path: Option<String>,
    pub dir_path: String,
    pub content_hash: String,
    pub last_scanned: String,
}

/// Droid cache entry
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CachedDroid {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub model: String,
    pub source: String,
    pub scope_type: String,
    pub scope_path: Option<String>,
    pub file_path: String,
    pub content_hash: String,
    pub last_scanned: String,
}

/// Insert or update a skill in the cache
pub fn upsert_skill(skill: &CachedSkill) -> Result<()> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    
    conn.execute(
        r#"
        INSERT OR REPLACE INTO skill_cache 
        (id, name, description, source, scope_type, scope_path, dir_path, content_hash, last_scanned)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
        "#,
        params![
            skill.id,
            skill.name,
            skill.description,
            skill.source,
            skill.scope_type,
            skill.scope_path,
            skill.dir_path,
            skill.content_hash,
            skill.last_scanned,
        ],
    )?;
    
    Ok(())
}

/// Insert or update a droid in the cache
pub fn upsert_droid(droid: &CachedDroid) -> Result<()> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    
    conn.execute(
        r#"
        INSERT OR REPLACE INTO droid_cache 
        (id, name, description, model, source, scope_type, scope_path, file_path, content_hash, last_scanned)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
        "#,
        params![
            droid.id,
            droid.name,
            droid.description,
            droid.model,
            droid.source,
            droid.scope_type,
            droid.scope_path,
            droid.file_path,
            droid.content_hash,
            droid.last_scanned,
        ],
    )?;
    
    Ok(())
}

/// Get all cached skills
pub fn get_all_skills() -> Result<Vec<CachedSkill>> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    
    let mut stmt = conn.prepare(
        "SELECT id, name, description, source, scope_type, scope_path, dir_path, content_hash, last_scanned FROM skill_cache"
    )?;
    
    let skills = stmt.query_map([], |row| {
        Ok(CachedSkill {
            id: row.get(0)?,
            name: row.get(1)?,
            description: row.get(2)?,
            source: row.get(3)?,
            scope_type: row.get(4)?,
            scope_path: row.get(5)?,
            dir_path: row.get(6)?,
            content_hash: row.get(7)?,
            last_scanned: row.get(8)?,
        })
    })?.collect::<Result<Vec<_>, _>>()?;
    
    Ok(skills)
}

/// Get all cached droids
pub fn get_all_droids() -> Result<Vec<CachedDroid>> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    
    let mut stmt = conn.prepare(
        "SELECT id, name, description, model, source, scope_type, scope_path, file_path, content_hash, last_scanned FROM droid_cache"
    )?;
    
    let droids = stmt.query_map([], |row| {
        Ok(CachedDroid {
            id: row.get(0)?,
            name: row.get(1)?,
            description: row.get(2)?,
            model: row.get(3)?,
            source: row.get(4)?,
            scope_type: row.get(5)?,
            scope_path: row.get(6)?,
            file_path: row.get(7)?,
            content_hash: row.get(8)?,
            last_scanned: row.get(9)?,
        })
    })?.collect::<Result<Vec<_>, _>>()?;
    
    Ok(droids)
}

/// Clear all cached skills
pub fn clear_skill_cache() -> Result<()> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    conn.execute("DELETE FROM skill_cache", [])?;
    Ok(())
}

/// Clear all cached droids
pub fn clear_droid_cache() -> Result<()> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    conn.execute("DELETE FROM droid_cache", [])?;
    Ok(())
}

/// Get skills by source
pub fn get_skills_by_source(source: &str) -> Result<Vec<CachedSkill>> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    
    let mut stmt = conn.prepare(
        "SELECT id, name, description, source, scope_type, scope_path, dir_path, content_hash, last_scanned 
         FROM skill_cache WHERE source = ?1"
    )?;
    
    let skills = stmt.query_map([source], |row| {
        Ok(CachedSkill {
            id: row.get(0)?,
            name: row.get(1)?,
            description: row.get(2)?,
            source: row.get(3)?,
            scope_type: row.get(4)?,
            scope_path: row.get(5)?,
            dir_path: row.get(6)?,
            content_hash: row.get(7)?,
            last_scanned: row.get(8)?,
        })
    })?.collect::<Result<Vec<_>, _>>()?;
    
    Ok(skills)
}

/// Get droids by source
pub fn get_droids_by_source(source: &str) -> Result<Vec<CachedDroid>> {
    let guard = get_connection()?;
    let conn = guard.as_ref().context("Database not initialized")?;
    
    let mut stmt = conn.prepare(
        "SELECT id, name, description, model, source, scope_type, scope_path, file_path, content_hash, last_scanned 
         FROM droid_cache WHERE source = ?1"
    )?;
    
    let droids = stmt.query_map([source], |row| {
        Ok(CachedDroid {
            id: row.get(0)?,
            name: row.get(1)?,
            description: row.get(2)?,
            model: row.get(3)?,
            source: row.get(4)?,
            scope_type: row.get(5)?,
            scope_path: row.get(6)?,
            file_path: row.get(7)?,
            content_hash: row.get(8)?,
            last_scanned: row.get(9)?,
        })
    })?.collect::<Result<Vec<_>, _>>()?;
    
    Ok(droids)
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_db_path() {
        let path = get_db_path();
        assert!(path.to_string_lossy().contains("DroidManager"));
    }
}
