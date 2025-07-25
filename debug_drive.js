// Quick script to check Google Drive folder structure
const { google } = require('googleapis');

async function checkDriveStructure() {
  // This would require OAuth setup - for now just log what we need to check
  console.log('Need to check:');
  console.log('1. Does folder ID 1XbEf9-izcqX2TX0m_g38Hy6zf_dNoOgq exist?');
  console.log('2. Is it in the correct parent Vehicle_Models folder?');
  console.log('3. Does it have correct permissions?');
  console.log('4. Can we see the uploaded FBX file inside it?');
}

checkDriveStructure();