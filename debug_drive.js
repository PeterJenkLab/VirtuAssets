// Debug script to check Google Drive folder structure and permissions
const { google } = require('googleapis');

const FOLDER_ID = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';

async function debugDriveAccess() {
  try {
    // Use service account or OAuth - we'll need to check the actual setup
    console.log('Checking Google Drive folder access...');
    console.log('Target folder ID:', FOLDER_ID);
    
    // This is just a template - we need to see the actual auth setup
    console.log('Run this in the browser console or check network tab:');
    console.log('gapi.client.drive.files.list({q: "parents in \'' + FOLDER_ID + '\'"})');
    
  } catch (error) {
    console.error('Error:', error);
  }
}

debugDriveAccess();