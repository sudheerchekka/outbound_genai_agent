//this function handles the recording callback to create a Transcription using Conversational Intelligence
exports.handler = async function(context, event, callback) {
  // Initialize Twilio client
  const client = context.getTwilioClient();
  
  // Create response object
  const response = new Twilio.Response();
  response.appendHeader('Content-Type', 'application/json');
  response.appendHeader('Access-Control-Allow-Origin', '*');
  
  try {
    // Get parameters from the request
    const recordingSid = event.RecordingSid; 
    const callSid = event.CallSid;
    const ciServiceid = context.CI_SERVICE_SID;
    const recordingUrl = event.RecordingUrl;
    
    console.log ("event.recordingSid: " + recordingSid);
    console.log ("event.CallSid: " + callSid);
    console.log ("event.recordingUrl: " + recordingUrl);
    console.log("recordingUrl:" + recordingUrl);

    const transcript = await client.intelligence.v2.transcripts.create({
      channel: {
        media_properties: {
          media_url: recordingUrl
        },
        participants: [
          {
            user_id: "id1",
            channel_participant: 1,
            media_participant_id: "+14083985848",
            full_name: "John Abu",
            image_url:
              "https://images.unsplash.com/photo-1554384645-13eab165c24b",
            role: "Customer",
          },
          {
            user_id: "id2",
            channel_participant: 2,
            media_participant_id: "+13345094690",
            full_name: "Virtual agent",
            image_url:
              "https://images.unsplash.com/photo-1438761681033-6461ffad8d80",
            role: "Agent",
          },
        ],
      },
      serviceSid: ciServiceid,
    });
    
    console.log ("transcript.sid: "+ transcript.sid)
    if (!transcript.sid) {
      throw new Error(`Transcription service error: ${transcriptionResponse.statusText}`);
    }
    
    // Return success response
    response.setStatusCode(200);
    response.setBody({
      success: true,
      message: 'Transcription initiated successfully',
      data: {
        recording_sid: recordingSid,
        call_sid: callSid,
        //transcription_job_id: transcriptionResult.job_id || transcriptionResult.id,
        //status: transcriptionResult.status || 'processing'
      }
    });
    
    return callback(null, response);
    
  } catch (error) {
    console.error('Error processing transcription:', error);
    
    response.setStatusCode(500);
    response.setBody({
      success: false,
      error: error.message || 'Internal server error',
      details: error.toString()
    });
    
    return callback(null, response);
  }
  
};