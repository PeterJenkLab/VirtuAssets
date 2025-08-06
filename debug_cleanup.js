// Debug script to manually clean up orphaned Thales client
// Run in browser console on any authenticated page

async function cleanupOrphanedClients() {
  try {
    console.log('🔧 Checking for orphaned clients...');
    
    // Get all clients
    const clientsResponse = await fetch('/api/clients');
    const clients = await clientsResponse.json();
    
    console.log('Current clients:', clients.map(c => c.name));
    
    // Find Thales client
    const thalesClient = clients.find(c => c.name === 'Thales');
    if (thalesClient) {
      console.log(`🗑️ Found orphaned Thales client (ID: ${thalesClient.id}), deleting...`);
      
      const deleteResponse = await fetch(`/api/clients/${thalesClient.id}`, {
        method: 'DELETE'
      });
      
      if (deleteResponse.ok) {
        console.log('✅ Thales client deleted successfully');
        console.log('🔄 Refreshing page...');
        setTimeout(() => location.reload(), 1000);
      } else {
        console.error('❌ Failed to delete Thales client:', await deleteResponse.text());
      }
    } else {
      console.log('ℹ️ No Thales client found');
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

cleanupOrphanedClients();