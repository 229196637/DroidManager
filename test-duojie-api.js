/**
 * Test script for duojie.games API
 * Tests different baseUrl configurations to find the working one
 */

const BASE_URLS = [
  'https://api.duojie.games',
  'https://api.duojie.games/v1',
];

// Replace with your actual API key
const API_KEY = 'YOUR_API_KEY_HERE';
const MODEL = 'glm-4.7';

async function testConfig(baseUrl, provider = 'openai') {
  console.log(`\n========================================`);
  console.log(`Testing: ${baseUrl}`);
  console.log(`Provider: ${provider}`);
  console.log(`========================================`);

  const endpoint = baseUrl.includes('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  console.log(`Endpoint: ${endpoint}`);

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_KEY}`,
  };

  const body = {
    model: MODEL,
    messages: [
      { role: 'user', content: 'Say "OK" if you can hear me.' }
    ],
    max_tokens: 10,
  };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    console.log(`Status: ${response.status}`);

    const text = await response.text();

    // Check if response is HTML
    if (text.trim().startsWith('<!') || text.trim().startsWith('<html')) {
      console.log('❌ ERROR: Received HTML instead of JSON');
      console.log('First 200 chars:', text.substring(0, 200));
      return false;
    }

    if (!response.ok) {
      console.log('❌ ERROR: Request failed');
      console.log('Response:', text);
      return false;
    }

    // Parse JSON
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      console.log('❌ ERROR: Failed to parse JSON');
      console.log('Response:', text);
      return false;
    }

    // Success!
    console.log('✅ SUCCESS!');
    console.log('Response:', JSON.stringify(data, null, 2));

    const content = data.choices?.[0]?.message?.content || data.content?.[0]?.text;
    console.log(`AI Reply: ${content}`);

    return true;
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function main() {
  console.log('duojie.games API Test Script');
  console.log('=============================\n');

  if (API_KEY === 'YOUR_API_KEY_HERE') {
    console.error('⚠️  Please update API_KEY in this script first!');
    process.exit(1);
  }

  let workingConfig = null;

  for (const baseUrl of BASE_URLS) {
    const success = await testConfig(baseUrl);
    if (success && !workingConfig) {
      workingConfig = { baseUrl, provider: 'openai' };
    }
  }

  console.log('\n========================================');
  console.log('SUMMARY');
  console.log('========================================');

  if (workingConfig) {
    console.log(`✅ Working config found:`);
    console.log(`   baseUrl: ${workingConfig.baseUrl}`);
    console.log(`   provider: ${workingConfig.provider}`);
    console.log(`\nPlease use this configuration in DroidManager.`);
  } else {
    console.log('❌ No working config found.');
    console.log('\nPossible issues:');
    console.log('1. API Key is invalid or expired');
    console.log('2. Model name is incorrect');
    console.log('3. Network connectivity issues');
    console.log('4. API endpoint format is different');
  }
}

main().catch(console.error);
