// SMS Gateway Service
// Handles SMS fallback when offline for extended periods

const SMS_FALLBACK_THRESHOLD_MINUTES = 5;
const EMERGENCY_SMS_NUMBER = '+1-DISASTER-SOS'; // Configure for your region

export class SMSGatewayService {
  constructor() {
    this.smsSentViaIntent = new Set(); // Track SOS sent via SMS intent
  }

  // Format SOS for SMS: "SOS|LAT|LNG|MESSAGE|USER_ID"
  formatSOSForSMS(alert, userId = 'anonymous') {
    const { latitude, longitude, message } = alert;
    const truncatedMsg = (message || 'Emergency').substring(0, 100);
    return `SOS|${latitude.toFixed(6)}|${longitude.toFixed(6)}|${truncatedMsg}|${userId}`;
  }

  // Check if we should trigger SMS fallback
  shouldTriggerSMSFallback(offlineDurationMinutes, hasPendingSOS) {
    return offlineDurationMinutes >= SMS_FALLBACK_THRESHOLD_MINUTES && hasPendingSOS;
  }

  // Trigger native SMS intent (mobile browsers)
  triggerSMSIntent(phoneNumber, message) {
    // Create SMS URI
    const smsUri = `sms:${phoneNumber}?body=${encodeURIComponent(message)}`;

    // Open SMS app
    window.location.href = smsUri;

    return {
      triggered: true,
      method: 'sms_intent',
      phoneNumber,
      message
    };
  }

  // Send SOS via SMS (when offline too long)
  async sendSOSViaSMS(alert, userId) {
    const alertKey = alert.offlineId || `${alert.latitude}-${alert.longitude}-${alert.createdAt}`;

    // Prevent duplicate SMS sends
    if (this.smsSentViaIntent.has(alertKey)) {
      return { triggered: false, reason: 'already_sent' };
    }

    const smsMessage = this.formatSOSForSMS(alert, userId);

    // Try to use Web Share API first (for compatible devices)
    if (navigator.share && navigator.canShare) {
      try {
        await navigator.share({
          title: 'Emergency SOS',
          text: smsMessage
        });
        this.smsSentViaIntent.add(alertKey);
        return { triggered: true, method: 'web_share' };
      } catch (err) {
        // Fall through to SMS intent
      }
    }

    // Fall back to SMS intent
    this.triggerSMSIntent(EMERGENCY_SMS_NUMBER, smsMessage);
    this.smsSentViaIntent.add(alertKey);

    return {
      triggered: true,
      method: 'sms_intent',
      message: smsMessage
    };
  }

  // Check if SMS fallback was already triggered for an alert
  wasSMSSent(offlineId) {
    return this.smsSentViaIntent.has(offlineId);
  }

  // Clear SMS sent tracking (for testing)
  clearTracking() {
    this.smsSentViaIntent.clear();
  }
}

export const smsGateway = new SMSGatewayService();
export default smsGateway;
