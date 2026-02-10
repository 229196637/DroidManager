//! RAG-like similarity detection service
//! Uses TF-IDF and cosine similarity to find similar skills/droids

use std::collections::{HashMap, HashSet};

/// Document for similarity comparison
#[derive(Debug, Clone)]
pub struct Document {
    pub id: String,
    pub name: String,
    pub description: String,
    pub content: String,
    pub source: String,
}

/// Similarity result
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SimilarityResult {
    pub id: String,
    pub name: String,
    pub source: String,
    pub score: f64,
    pub match_type: String, // "name", "description", "content"
}

/// Tokenize text into words
fn tokenize(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|s| !s.is_empty() && s.len() > 2)
        .map(|s| s.to_string())
        .collect()
}

/// Calculate term frequency for a document
fn term_frequency(tokens: &[String]) -> HashMap<String, f64> {
    let mut tf: HashMap<String, f64> = HashMap::new();
    let total = tokens.len() as f64;
    
    for token in tokens {
        *tf.entry(token.clone()).or_insert(0.0) += 1.0;
    }
    
    for value in tf.values_mut() {
        *value /= total;
    }
    
    tf
}

/// Calculate inverse document frequency
fn inverse_document_frequency(documents: &[Vec<String>]) -> HashMap<String, f64> {
    let n = documents.len() as f64;
    let mut df: HashMap<String, f64> = HashMap::new();
    
    for doc in documents {
        let unique_tokens: HashSet<_> = doc.iter().collect();
        for token in unique_tokens {
            *df.entry(token.clone()).or_insert(0.0) += 1.0;
        }
    }
    
    let mut idf: HashMap<String, f64> = HashMap::new();
    for (term, count) in df {
        idf.insert(term, (n / count).ln() + 1.0);
    }
    
    idf
}

/// Calculate TF-IDF vector
fn tfidf_vector(tf: &HashMap<String, f64>, idf: &HashMap<String, f64>) -> HashMap<String, f64> {
    let mut tfidf: HashMap<String, f64> = HashMap::new();
    
    for (term, tf_value) in tf {
        if let Some(idf_value) = idf.get(term) {
            tfidf.insert(term.clone(), tf_value * idf_value);
        }
    }
    
    tfidf
}

/// Calculate cosine similarity between two vectors
fn cosine_similarity(vec1: &HashMap<String, f64>, vec2: &HashMap<String, f64>) -> f64 {
    let mut dot_product = 0.0;
    let mut norm1 = 0.0;
    let mut norm2 = 0.0;
    
    // Get all unique terms
    let all_terms: HashSet<_> = vec1.keys().chain(vec2.keys()).collect();
    
    for term in all_terms {
        let v1 = vec1.get(term).unwrap_or(&0.0);
        let v2 = vec2.get(term).unwrap_or(&0.0);
        
        dot_product += v1 * v2;
        norm1 += v1 * v1;
        norm2 += v2 * v2;
    }
    
    if norm1 == 0.0 || norm2 == 0.0 {
        return 0.0;
    }
    
    dot_product / (norm1.sqrt() * norm2.sqrt())
}

/// Simple string similarity using Jaccard index
fn jaccard_similarity(s1: &str, s2: &str) -> f64 {
    let tokens1: HashSet<_> = tokenize(s1).into_iter().collect();
    let tokens2: HashSet<_> = tokenize(s2).into_iter().collect();
    
    if tokens1.is_empty() && tokens2.is_empty() {
        return 1.0;
    }
    
    let intersection = tokens1.intersection(&tokens2).count() as f64;
    let union = tokens1.union(&tokens2).count() as f64;
    
    if union == 0.0 {
        return 0.0;
    }
    
    intersection / union
}

/// Levenshtein distance for name matching
fn levenshtein_distance(s1: &str, s2: &str) -> usize {
    let s1 = s1.to_lowercase();
    let s2 = s2.to_lowercase();
    
    let len1 = s1.chars().count();
    let len2 = s2.chars().count();
    
    if len1 == 0 { return len2; }
    if len2 == 0 { return len1; }
    
    let mut matrix = vec![vec![0; len2 + 1]; len1 + 1];
    
    for i in 0..=len1 {
        matrix[i][0] = i;
    }
    for j in 0..=len2 {
        matrix[0][j] = j;
    }
    
    let s1_chars: Vec<_> = s1.chars().collect();
    let s2_chars: Vec<_> = s2.chars().collect();
    
    for i in 1..=len1 {
        for j in 1..=len2 {
            let cost = if s1_chars[i - 1] == s2_chars[j - 1] { 0 } else { 1 };
            matrix[i][j] = (matrix[i - 1][j] + 1)
                .min(matrix[i][j - 1] + 1)
                .min(matrix[i - 1][j - 1] + cost);
        }
    }
    
    matrix[len1][len2]
}

/// Name similarity based on Levenshtein distance
fn name_similarity(s1: &str, s2: &str) -> f64 {
    let max_len = s1.len().max(s2.len());
    if max_len == 0 {
        return 1.0;
    }
    
    let distance = levenshtein_distance(s1, s2);
    1.0 - (distance as f64 / max_len as f64)
}

/// Find similar documents using TF-IDF
pub fn find_similar_documents(
    query: &Document,
    corpus: &[Document],
    threshold: f64,
) -> Vec<SimilarityResult> {
    if corpus.is_empty() {
        return Vec::new();
    }
    
    let mut results = Vec::new();
    
    // Tokenize all documents
    let query_tokens = tokenize(&format!("{} {} {}", query.name, query.description, query.content));
    let corpus_tokens: Vec<Vec<String>> = corpus
        .iter()
        .map(|doc| tokenize(&format!("{} {} {}", doc.name, doc.description, doc.content)))
        .collect();
    
    // Calculate IDF
    let mut all_docs = corpus_tokens.clone();
    all_docs.push(query_tokens.clone());
    let idf = inverse_document_frequency(&all_docs);
    
    // Calculate query TF-IDF
    let query_tf = term_frequency(&query_tokens);
    let query_tfidf = tfidf_vector(&query_tf, &idf);
    
    // Compare with each document
    for (i, doc) in corpus.iter().enumerate() {
        // Skip if same document
        if doc.id == query.id {
            continue;
        }
        
        // Check name similarity
        let name_sim = name_similarity(&query.name, &doc.name);
        if name_sim >= threshold {
            results.push(SimilarityResult {
                id: doc.id.clone(),
                name: doc.name.clone(),
                source: doc.source.clone(),
                score: name_sim,
                match_type: "name".to_string(),
            });
            continue;
        }
        
        // Check description similarity
        let desc_sim = jaccard_similarity(&query.description, &doc.description);
        if desc_sim >= threshold {
            results.push(SimilarityResult {
                id: doc.id.clone(),
                name: doc.name.clone(),
                source: doc.source.clone(),
                score: desc_sim,
                match_type: "description".to_string(),
            });
            continue;
        }
        
        // Check content similarity using TF-IDF
        let doc_tf = term_frequency(&corpus_tokens[i]);
        let doc_tfidf = tfidf_vector(&doc_tf, &idf);
        let content_sim = cosine_similarity(&query_tfidf, &doc_tfidf);
        
        if content_sim >= threshold {
            results.push(SimilarityResult {
                id: doc.id.clone(),
                name: doc.name.clone(),
                source: doc.source.clone(),
                score: content_sim,
                match_type: "content".to_string(),
            });
        }
    }
    
    // Sort by score descending
    results.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    
    results
}

/// Quick check if a name is too similar to existing names
pub fn check_name_conflicts(name: &str, existing_names: &[String], threshold: f64) -> Vec<(String, f64)> {
    let mut conflicts = Vec::new();
    
    for existing in existing_names {
        let sim = name_similarity(name, existing);
        if sim >= threshold {
            conflicts.push((existing.clone(), sim));
        }
    }
    
    conflicts.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
    conflicts
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_tokenize() {
        let tokens = tokenize("Hello, World! This is a test.");
        assert!(tokens.contains(&"hello".to_string()));
        assert!(tokens.contains(&"world".to_string()));
        assert!(tokens.contains(&"this".to_string()));
        assert!(tokens.contains(&"test".to_string()));
        // Short words should be filtered
        assert!(!tokens.contains(&"is".to_string()));
        assert!(!tokens.contains(&"a".to_string()));
    }
    
    #[test]
    fn test_name_similarity() {
        assert!((name_similarity("test", "test") - 1.0).abs() < 0.001);
        assert!((name_similarity("test", "tset") - 0.5).abs() < 0.001);
        assert!(name_similarity("hello", "world") < 0.5);
    }
    
    #[test]
    fn test_jaccard_similarity() {
        let sim = jaccard_similarity("hello world", "hello there");
        assert!(sim > 0.0 && sim < 1.0);
        
        let sim_same = jaccard_similarity("hello world", "hello world");
        assert!((sim_same - 1.0).abs() < 0.001);
    }
    
    #[test]
    fn test_check_name_conflicts() {
        let existing = vec![
            "code-reviewer".to_string(),
            "test-writer".to_string(),
            "doc-generator".to_string(),
        ];
        
        let conflicts = check_name_conflicts("code-review", &existing, 0.7);
        assert!(!conflicts.is_empty());
        assert_eq!(conflicts[0].0, "code-reviewer");
    }
    
    #[test]
    fn test_find_similar_documents() {
        let query = Document {
            id: "new".to_string(),
            name: "code-reviewer".to_string(),
            description: "Reviews code for bugs".to_string(),
            content: "Review code and find bugs".to_string(),
            source: "factory".to_string(),
        };
        
        let corpus = vec![
            Document {
                id: "1".to_string(),
                name: "code-review".to_string(),
                description: "Code review assistant".to_string(),
                content: "Help review code".to_string(),
                source: "factory".to_string(),
            },
            Document {
                id: "2".to_string(),
                name: "test-writer".to_string(),
                description: "Writes tests".to_string(),
                content: "Generate unit tests".to_string(),
                source: "factory".to_string(),
            },
        ];
        
        let results = find_similar_documents(&query, &corpus, 0.5);
        assert!(!results.is_empty());
    }
}
