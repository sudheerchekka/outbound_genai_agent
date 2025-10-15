
exports.handler = async function(context, event, callback) {
  // Get environment variables
  const AIRTABLE_API_KEY = context.AIRTABLE_API_KEY;
  const AIRTABLE_BASE_ID = context.AIRTABLE_BASE_ID;
  const AIRTABLE_TABLE_NAME = context.AIRTABLE_TABLE_NAME;

  // Airtable field name mappings - adjust these to match your table structure
  const FIELD_NAMES = {
    phone: 'phone',
    appointmentDate: 'appt_date',
    appointmentTime: 'appt_time',
    notes: 'notes'
  };

  // Create response with CORS headers
  const response = new Twilio.Response();
  response.appendHeader('Content-Type', 'application/json');
  response.appendHeader('Access-Control-Allow-Origin', '*');
  response.appendHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.appendHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Validate required parameters
  if (!event.phone) {
    response.setStatusCode(400);
    response.setBody({
      success: false,
      error: 'Phone number is required'
    });
    return callback(null, response);
  }

  if (!event.appointmentDate) {
    response.setStatusCode(400);
    response.setBody({
      success: false,
      error: 'Appointment date is required'
    });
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

console.log ("phone: " + event.phone);

  const phone = event.phone;
  const appointmentDate = event.appointmentDate;
  const appointmentTime = event.appointmentTime || null;
  const notes = event.notes || null;

  const AIRTABLE_API_URL = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${encodeURIComponent(AIRTABLE_TABLE_NAME)}`;

console.log("AIRTABLE_API_URL: " + AIRTABLE_API_URL);
console.log("notes: " + notes);

  try {
    // Step 1: Search for record by phone number
    const phoneField = FIELD_NAMES.phone;
    //const searchFormula = `{${phoneField}}='${phone.replace(/'/g, "\\'")}'`;
    //const searchFormula = `{${phoneField}}="${phone.replace(/'/g, "\\'")}"`;
    const searchFormula = `FIND("${phone}", {${phoneField}}) > 0`;

    console.log ("searchFormula: " + searchFormula);
   // `{${fieldName}} = "${searchTerm}"`
   //SEARCH("searchTerm", {MyTextField}) > 0
    
    const searchUrl = `${AIRTABLE_API_URL}?filterByFormula=${encodeURIComponent(searchFormula)}&maxRecords=1`;
    
    const searchResponse = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!searchResponse.ok) {
      const errorData = await searchResponse.text();
      console.error('Airtable search error:', errorData);
      response.setStatusCode(searchResponse.status);
      response.setBody({
        success: false,
        error: 'Failed to search Airtable',
        details: errorData
      });
      return callback(null, response);
    }

    const searchData = await searchResponse.json();

    // Check if record exists
    if (!searchData.records || searchData.records.length === 0) {
      response.setStatusCode(404);
      response.setBody({
        success: false,
        error: `No record found for phone number: ${phone}`,
        message: 'Please create a record first before updating appointment'
      });
      return callback(null, response);
    }

    const recordId = searchData.records[0].id;
    const existingFields = searchData.records[0].fields;

    // Step 2: Prepare update fields
    const updateFields = {
      [FIELD_NAMES.appointmentDate]: appointmentDate
    };

    if (appointmentTime) {
      updateFields[FIELD_NAMES.appointmentTime] = appointmentTime;
    }

    if (notes) {
      updateFields[FIELD_NAMES.notes] = notes;
    }



    // Step 3: Update the record
    const updateUrl = `${AIRTABLE_API_URL}/${recordId}`;
    
    const updateResponse = await fetch(updateUrl, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: updateFields,
        typecast: true
      })
    });

    if (!updateResponse.ok) {
      const errorData = await updateResponse.text();
      console.error('Airtable update error:', errorData);
      response.setStatusCode(updateResponse.status);
      response.setBody({
        success: false,
        error: 'Failed to update Airtable record',
        details: errorData
      });
      return callback(null, response);
    }

    const updatedRecord = await updateResponse.json();

    // Step 4: Return success response
    response.setStatusCode(200);
    response.setBody({
      success: true,
      message: 'Appointment updated successfully',
      recordId: recordId,
      phone: phone,
      appointment: {
        date: appointmentDate,
        time: appointmentTime || 'Not specified',
        notes: notes || 'None'
      },
      record: {
        id: updatedRecord.id,
        fields: updatedRecord.fields,
        createdTime: updatedRecord.createdTime
      }
    });

    return callback(null, response);

  } catch (error) {
    console.error('Error updating appointment:', error);
    response.setStatusCode(500);
    response.setBody({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
    return callback(null, response);
  }
};
