exports.handler = async function(context, event, callback) {
  // Get environment variables
  const AIRTABLE_API_KEY = context.AIRTABLE_API_KEY;
  const AIRTABLE_BASE_ID = context.AIRTABLE_BASE_ID;
  const AIRTABLE_TABLE_NAME = "open_slots";

  // Airtable field name mappings - adjust these to match your table structure
  const FIELD_NAMES = {
    physician: 'physician',
    appointmentDate: 'appt_date',
    appointmentTime: 'appt_time',
    status: 'status'
  };

  // Create response with CORS headers
  const response = new Twilio.Response();
  response.appendHeader('Content-Type', 'application/json');
  response.appendHeader('Access-Control-Allow-Origin', '*');
  response.appendHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  response.appendHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle OPTIONS for CORS preflight
  if (context.request && context.request.method === 'OPTIONS') {
    response.setStatusCode(204);
    return callback(null, response);
  }

  // Validate environment variables
  if (!AIRTABLE_API_KEY || !AIRTABLE_BASE_ID || !AIRTABLE_TABLE_NAME) {
    response.setStatusCode(500);
    response.setBody({
      success: false,
      error: 'Airtable configuration is missing. Please set environment variables.'
    });
    return callback(null, response);
  }

  // Get query parameters
  //const physicianFilter = event.physician || null;
  //const startDate = event.startDate || new Date().toISOString().split('T')[0]; // Default to today
  //const limit = Math.min(parseInt(event.limit) || 3, 10); // Default 3, max 10
  const limit = 3;

  const AIRTABLE_API_URL = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${encodeURIComponent(AIRTABLE_TABLE_NAME)}`;

  try {
    // Build filter formula
    let filterFormulas = [];

    // Filter by "open" status (REQUIRED)
    filterFormulas.push(`{${FIELD_NAMES.status}}='open'`);

    // Filter by start date (only future appointments)
    //filterFormulas.push(`IS_AFTER({${FIELD_NAMES.appointmentDate}}, '${startDate}') = TRUE()`);

    // Filter by physician if specified
    // if (physicianFilter) {
    //   filterFormulas.push(`{${FIELD_NAMES.physician}}='${physicianFilter.replace(/'/g, "\\'")}'`);
    // }

    // // Ensure required fields are not blank
     //filterFormulas.push(`{${FIELD_NAMES.physician}}!=BLANK()`);
    // filterFormulas.push(`{${FIELD_NAMES.appointmentDate}}!=BLANK()`);
    // filterFormulas.push(`{${FIELD_NAMES.appointmentTime}}!=BLANK()`);

    // Combine filters with AND
    const filterFormula = `AND(${filterFormulas.join(',')})`;

    // Build request URL with parameters
    const params = new URLSearchParams({
      maxRecords: 3
    });

    params.append('filterByFormula', filterFormula);

    const searchUrl = `${AIRTABLE_API_URL}?${params.toString()}`;

    console.log('Fetching open slots with filter:', filterFormula);

    // Fetch from Airtable
    const airtableResponse = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!airtableResponse.ok) {
      const errorData = await airtableResponse.text();
      console.error('Airtable error:', errorData);
      response.setStatusCode(airtableResponse.status);
      response.setBody({
        success: false,
        error: 'Failed to fetch from Airtable',
        details: errorData
      });
      return callback(null, response);
    }

    const data = await airtableResponse.json();

    // Check if any records found
    if (!data.records || data.records.length === 0) {
      response.setStatusCode(200); // Use 200 instead of 404 for better UX
      response.setBody({
        success: true,
        count: 0,
        slots: [],
        message: 'No open appointment slots found',
        filters: {
          //physician: physicianFilter || 'any',
          //startDate: startDate,
          limit: limit
        }
      });
      return callback(null, response);
    }

    // Format the slots
    const slots = data.records.map((record, index) => {
      const fields = record.fields;
      
      return {
        slotNumber: index + 1,
        //recordId: record.id,
        physician: fields[FIELD_NAMES.physician],
        appointmentDate: fields[FIELD_NAMES.appointmentDate],
        appointmentTime: fields[FIELD_NAMES.appointmentTime],
        // Format as human-readable string
        //displayText: `${fields[FIELD_NAMES.physician]} - ${formatDate(fields[FIELD_NAMES.appointmentDate])} at ${fields[FIELD_NAMES.appointmentTime]}`
      };
    });

    // Return success response
    response.setStatusCode(200);
    response.setBody({
      success: true,
      count: slots.length,
      slots: slots
      //message: `Found ${slots.length} open appointment slot${slots.length !== 1 ? 's' : ''}`
    });

    return callback(null, response);

  } catch (error) {
    console.error('Error fetching open slots:', error);
    response.setStatusCode(500);
    response.setBody({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
    return callback(null, response);
  }
};

/**
 * Helper function to format date as human-readable
 */
function formatDate(dateString) {
  if (!dateString) return 'N/A';
  
  try {
    const date = new Date(dateString);
    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
  } catch (e) {
    return dateString;
  }
}