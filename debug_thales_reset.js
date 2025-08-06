// Simple script to reset Thales client for debugging
// Run this in the browser console on the client management page

async function resetThalesClient() {
  try {
    console.log('🔧 Resetting Thales client...');
    
    // First, try to delete existing Thales client (if it exists)
    const clientsResponse = await fetch('/api/clients');
    const clients = await clientsResponse.json();
    const thalesClient = clients.find(c => c.name === 'Thales');
    
    if (thalesClient) {
      console.log(`🗑️ Found Thales client (ID: ${thalesClient.id}), deleting...`);
      const deleteResponse = await fetch(`/api/clients/${thalesClient.id}`, {
        method: 'DELETE'
      });
      
      if (deleteResponse.ok) {
        console.log('✅ Thales client deleted successfully');
      } else {
        console.error('❌ Failed to delete Thales client:', await deleteResponse.text());
      }
    } else {
      console.log('ℹ️ No existing Thales client found');
    }
    
    // Trigger sync to recreate Thales from Google Drive
    console.log('🔄 Triggering sync to recreate Thales...');
    const syncResponse = await fetch('/api/models/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (syncResponse.ok) {
      console.log('✅ Sync completed, Thales should be recreated');
      
      // Refresh the page to see the new client
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } else {
      console.error('❌ Sync failed:', await syncResponse.text());
    }
    
  } catch (error) {
    console.error('❌ Error resetting Thales client:', error);
  }
}

// Run the reset
resetThalesClient();