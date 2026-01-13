/**
 * Native SMS Service
 * Uses the device's native SMS capability to send emergency messages
 * Works on all mobile devices via sms: URI scheme
 */

// Emergency number that receives SOS alerts (configure for your region)
const EMERGENCY_SMS_NUMBER = '+1234567890'; // Replace with actual emergency number

/**
 * Format an SOS message for SMS
 */
export function formatSOSMessage(data) {
  const { latitude, longitude, message, severity, userName, userPhone } = data;

  // Create a compact SMS message with all critical info
  const parts = [
    `🆘 SOS ALERT`,
    `Severity: ${severity?.toUpperCase() || 'HIGH'}`,
    message ? `Message: ${message}` : null,
    `Location: ${latitude?.toFixed(6)}, ${longitude?.toFixed(6)}`,
    `Maps: https://maps.google.com/?q=${latitude},${longitude}`,
    userName ? `From: ${userName}` : null,
    userPhone ? `Phone: ${userPhone}` : null,
    `Time: ${new Date().toLocaleString()}`
  ].filter(Boolean);

  return parts.join('\n');
}

/**
 * Format a general message for SMS
 */
export function formatMessage(content, userName) {
  return `[DisasterComm] ${userName ? `From ${userName}: ` : ''}${content}`;
}

/**
 * Send SMS using native SMS app (sms: URI scheme)
 * This opens the device's native SMS app with pre-filled content
 *
 * @param {string} phoneNumber - Recipient phone number
 * @param {string} message - Message content
 * @returns {boolean} - Whether SMS was triggered
 */
export function sendSMSNative(phoneNumber, message) {
  try {
    // Encode the message for URL
    const encodedMessage = encodeURIComponent(message);

    // Different formats for different platforms
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /Android/.test(navigator.userAgent);

    let smsUrl;

    if (isIOS) {
      // iOS uses &body= format
      smsUrl = `sms:${phoneNumber}&body=${encodedMessage}`;
    } else {
      // Android and others use ?body= format
      smsUrl = `sms:${phoneNumber}?body=${encodedMessage}`;
    }

    // Open SMS app
    window.location.href = smsUrl;

    return true;
  } catch (error) {
    console.error('Failed to open SMS app:', error);
    return false;
  }
}

/**
 * Send SMS to multiple recipients
 *
 * @param {string[]} phoneNumbers - Array of phone numbers
 * @param {string} message - Message content
 */
export function sendSMSToMultiple(phoneNumbers, message) {
  // For multiple recipients, we need to open SMS app multiple times
  // or use comma-separated numbers (supported on some devices)

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const encodedMessage = encodeURIComponent(message);

  if (isIOS) {
    // iOS supports multiple recipients with semicolon
    const recipients = phoneNumbers.join(';');
    window.location.href = `sms:${recipients}&body=${encodedMessage}`;
  } else {
    // Android supports comma-separated
    const recipients = phoneNumbers.join(',');
    window.location.href = `sms:${recipients}?body=${encodedMessage}`;
  }
}

/**
 * Send SOS via SMS to emergency contacts
 *
 * @param {Object} sosData - SOS data including location and message
 * @param {string[]} emergencyContacts - Array of emergency contact numbers
 */
export function sendSOSviaSMS(sosData, emergencyContacts = []) {
  const message = formatSOSMessage(sosData);

  // Add default emergency number if no contacts provided
  const recipients = emergencyContacts.length > 0
    ? emergencyContacts
    : [EMERGENCY_SMS_NUMBER];

  sendSMSToMultiple(recipients, message);

  // Log for debugging
  console.log('SOS SMS triggered to:', recipients);
  console.log('Message:', message);

  return { sent: true, recipients, message };
}

/**
 * Check if device supports native SMS
 */
export function canSendSMS() {
  // Check if we're on a mobile device
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  // Check if sms: protocol is likely supported
  // Note: There's no reliable way to detect this, so we assume mobile devices support it
  return isMobile;
}

/**
 * Get emergency contacts from localStorage
 */
export function getEmergencyContacts() {
  try {
    const settings = JSON.parse(localStorage.getItem('disasterComm_settings') || '{}');
    const contacts = settings.emergencyContacts || [];

    // Also include the main emergency contact if set
    if (settings.emergencyContact) {
      contacts.unshift(settings.emergencyContact);
    }

    // Remove duplicates and empty values
    return [...new Set(contacts.filter(Boolean))];
  } catch (error) {
    console.error('Failed to get emergency contacts:', error);
    return [];
  }
}

/**
 * Save emergency contacts to localStorage
 */
export function saveEmergencyContacts(contacts) {
  try {
    const settings = JSON.parse(localStorage.getItem('disasterComm_settings') || '{}');
    settings.emergencyContacts = contacts.filter(Boolean);
    localStorage.setItem('disasterComm_settings', JSON.stringify(settings));
    return true;
  } catch (error) {
    console.error('Failed to save emergency contacts:', error);
    return false;
  }
}

/**
 * SMS Fallback Service
 * Monitors offline duration and triggers SMS when threshold is exceeded
 */
class SMSFallbackService {
  constructor() {
    this.offlineStartTime = null;
    this.fallbackTriggered = false;
    this.pendingSOSAlerts = [];
    this.checkInterval = null;

    // Fallback threshold in milliseconds (5 minutes)
    this.FALLBACK_THRESHOLD = 5 * 60 * 1000;
  }

  start() {
    // Monitor online/offline status
    window.addEventListener('online', this.handleOnline.bind(this));
    window.addEventListener('offline', this.handleOffline.bind(this));

    // Check initial status
    if (!navigator.onLine) {
      this.handleOffline();
    }

    // Periodic check
    this.checkInterval = setInterval(() => this.checkFallback(), 30000);

    console.log('SMS Fallback Service started');
  }

  stop() {
    window.removeEventListener('online', this.handleOnline.bind(this));
    window.removeEventListener('offline', this.handleOffline.bind(this));

    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
  }

  handleOffline() {
    if (!this.offlineStartTime) {
      this.offlineStartTime = Date.now();
      this.fallbackTriggered = false;
      console.log('Device went offline, starting fallback timer');
    }
  }

  handleOnline() {
    this.offlineStartTime = null;
    this.fallbackTriggered = false;
    this.pendingSOSAlerts = [];
    console.log('Device back online, fallback timer reset');
  }

  checkFallback() {
    if (!this.offlineStartTime || this.fallbackTriggered) return;

    const offlineDuration = Date.now() - this.offlineStartTime;

    if (offlineDuration >= this.FALLBACK_THRESHOLD && this.pendingSOSAlerts.length > 0) {
      console.log('Offline threshold exceeded, triggering SMS fallback');
      this.triggerSMSFallback();
    }
  }

  queueSOSAlert(sosData) {
    this.pendingSOSAlerts.push({
      ...sosData,
      queuedAt: Date.now()
    });

    // If already past threshold, trigger immediately
    if (this.offlineStartTime) {
      const offlineDuration = Date.now() - this.offlineStartTime;
      if (offlineDuration >= this.FALLBACK_THRESHOLD) {
        this.triggerSMSFallback();
      }
    }
  }

  triggerSMSFallback() {
    if (this.fallbackTriggered || this.pendingSOSAlerts.length === 0) return;

    this.fallbackTriggered = true;

    const emergencyContacts = getEmergencyContacts();

    // Send the most recent SOS alert
    const latestSOS = this.pendingSOSAlerts[this.pendingSOSAlerts.length - 1];

    // Add offline indicator to message
    const sosDataWithOfflineNote = {
      ...latestSOS,
      message: `[OFFLINE FALLBACK] ${latestSOS.message || 'Emergency SOS'}`
    };

    sendSOSviaSMS(sosDataWithOfflineNote, emergencyContacts);

    // Clear pending alerts
    this.pendingSOSAlerts = [];
  }

  // Force trigger SMS (manual)
  forceTrigger(sosData) {
    const emergencyContacts = getEmergencyContacts();
    return sendSOSviaSMS(sosData, emergencyContacts);
  }
}

// Export singleton instance
export const smsFallbackService = new SMSFallbackService();

export default {
  sendSMSNative,
  sendSMSToMultiple,
  sendSOSviaSMS,
  formatSOSMessage,
  formatMessage,
  canSendSMS,
  getEmergencyContacts,
  saveEmergencyContacts,
  smsFallbackService
};
