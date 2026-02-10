//! Tauri commands for similarity detection

use crate::database;
use crate::services::similarity::{
    Document, SimilarityResult,
    find_similar_documents, check_name_conflicts,
};

/// Find similar skills to a given skill
#[tauri::command]
pub async fn find_similar_skills(
    name: String,
    description: String,
    content: String,
    threshold: Option<f64>,
) -> Result<Vec<SimilarityResult>, String> {
    let threshold = threshold.unwrap_or(0.6);
    
    // Get cached skills from database
    let cached_skills = database::get_all_skills()
        .map_err(|e| e.to_string())?;
    
    // Convert to documents
    let corpus: Vec<Document> = cached_skills
        .iter()
        .map(|skill| Document {
            id: skill.id.clone(),
            name: skill.name.clone(),
            description: skill.description.clone().unwrap_or_default(),
            content: String::new(), // We don't store full content in cache
            source: skill.source.clone(),
        })
        .collect();
    
    let query = Document {
        id: String::new(),
        name,
        description,
        content,
        source: "query".to_string(),
    };
    
    let results = find_similar_documents(&query, &corpus, threshold);
    Ok(results)
}

/// Find similar droids to a given droid
#[tauri::command]
pub async fn find_similar_droids(
    name: String,
    description: String,
    content: String,
    threshold: Option<f64>,
) -> Result<Vec<SimilarityResult>, String> {
    let threshold = threshold.unwrap_or(0.6);
    
    // Get cached droids from database
    let cached_droids = database::get_all_droids()
        .map_err(|e| e.to_string())?;
    
    // Convert to documents
    let corpus: Vec<Document> = cached_droids
        .iter()
        .map(|droid| Document {
            id: droid.id.clone(),
            name: droid.name.clone(),
            description: droid.description.clone().unwrap_or_default(),
            content: String::new(),
            source: droid.source.clone(),
        })
        .collect();
    
    let query = Document {
        id: String::new(),
        name,
        description,
        content,
        source: "query".to_string(),
    };
    
    let results = find_similar_documents(&query, &corpus, threshold);
    Ok(results)
}

/// Check if a skill name conflicts with existing skills
#[tauri::command]
pub async fn check_skill_name_conflicts(
    name: String,
    threshold: Option<f64>,
) -> Result<Vec<(String, f64)>, String> {
    let threshold = threshold.unwrap_or(0.7);
    
    let cached_skills = database::get_all_skills()
        .map_err(|e| e.to_string())?;
    
    let existing_names: Vec<String> = cached_skills
        .iter()
        .map(|s| s.name.clone())
        .collect();
    
    let conflicts = check_name_conflicts(&name, &existing_names, threshold);
    Ok(conflicts)
}

/// Check if a droid name conflicts with existing droids
#[tauri::command]
pub async fn check_droid_name_conflicts(
    name: String,
    threshold: Option<f64>,
) -> Result<Vec<(String, f64)>, String> {
    let threshold = threshold.unwrap_or(0.7);
    
    let cached_droids = database::get_all_droids()
        .map_err(|e| e.to_string())?;
    
    let existing_names: Vec<String> = cached_droids
        .iter()
        .map(|d| d.name.clone())
        .collect();
    
    let conflicts = check_name_conflicts(&name, &existing_names, threshold);
    Ok(conflicts)
}

#[cfg(test)]
mod tests {
    #[test]
    fn test_placeholder() {
        // Commands are tested via integration tests
        assert!(true);
    }
}
