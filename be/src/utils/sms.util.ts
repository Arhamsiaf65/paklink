export const sendSMS = async (phoneNumber: string, message: string) => {
    // We would integrate an actual SMS gateway (e.g. Twilio, AWS SNS) here
    console.log(`\n================= SMS MOCK =================`);
    console.log(`To: ${phoneNumber}`);
    console.log(`Message: ${message}`);
    console.log(`============================================\n`);
    
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 500));
};
