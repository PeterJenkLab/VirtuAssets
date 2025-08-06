// Simple debug script to check client data
const fetch = require('node-fetch');

async function debugClients() {
  try {
    const response = await fetch('http://localhost:5000/api/clients');
    const clients = await response.json();
    
    console.log('=== CLIENT DEBUG ===');
    console.log('Total clients:', clients.length);
    
    clients.forEach(client => {
      console.log(`\nClient: ${client.name}`);
      console.log(`  ID: ${client.id}`);
      console.log(`  logoUrl: ${client.logoUrl || 'NOT SET'}`);
      console.log(`  googleFolderId: ${client.googleFolderId || 'NOT SET'}`);
      console.log(`  color: ${client.color}`);
    });
    
  } catch (error) {
    console.error('Error fetching clients:', error.message);
  }
}

debugClients();