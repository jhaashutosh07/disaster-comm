import { useState, useCallback, useEffect } from 'react';
import { useGeolocation } from '../hooks/useGeolocation';
import { useOfflineQueue } from '../hooks/useOfflineQueue';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useToast } from './Toast';
import { Icons } from './Icons';
import {
  sendSOSviaSMS,
  canSendSMS,
  getEmergencyContacts,
  smsFallbackService
} from '../services/nativeSMS';

const severityOptions = [
  { value: 'low', label: 'Low', desc: 'Need assistance soon', color: 'var(--severity-low)' },
  { value: 'medium', label: 'Medium', desc: 'Urgent help needed', color: 'var(--severity-medium)' },
  { value: 'high', label: 'High', desc: 'Emergency situation', color: 'var(--severity-high)' },
  { value: 'critical', label: 'Critical', desc: 'Life threatening', color: 'var(--severity-critical)' }
];

export function SOSButton() {
  const [isActivating, setIsActivating] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showSMSHelp, setShowSMSHelp] = useState(false);
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState('high');
  const [countdown, setCountdown] = useState(null);
  const [sendMethod, setSendMethod] = useState('auto'); // 'auto', 'sms', 'internet'

  const { location, loading: locationLoading, getCurrentLocation } = useGeolocation();
  const { queueSOSAlert, pendingSOS } = useOfflineQueue();
  const { isOnline, offlineDuration } = useNetworkStatus();
  const toast = useToast();

  const isMobile = canSendSMS();
  const emergencyContacts = getEmergencyContacts();
  const hasEmergencyContacts = emergencyContacts.length > 0;

  // Get user settings
  const getUserSettings = () => {
    try {
      return JSON.parse(localStorage.getItem('disasterComm_settings') || '{}');
    } catch {
      return {};
    }
  };

  // Start SMS fallback service
  useEffect(() => {
    smsFallbackService.start();
    return () => smsFallbackService.stop();
  }, []);

  // Countdown for auto-send
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      sendSOS();
      return;
    }
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSOSClick = useCallback(() => {
    // Haptic feedback
    if (navigator.vibrate) {
      navigator.vibrate([50, 30, 50]);
    }
    setShowConfirm(true);
    getCurrentLocation();
  }, [getCurrentLocation]);

  const sendSOS = useCallback(async () => {
    if (!location) {
      toast.error('Unable to get location. Please enable GPS.', 'Location Required');
      return;
    }

    setIsActivating(true);
    setCountdown(null);

    // Strong haptic for SOS send
    if (navigator.vibrate) {
      navigator.vibrate([100, 50, 100, 50, 200]);
    }

    const settings = getUserSettings();
    const sosData = {
      latitude: location.latitude,
      longitude: location.longitude,
      message: message || 'Emergency SOS - Immediate assistance needed',
      severity,
      userName: settings.userName,
      userPhone: settings.userPhone
    };

    try {
      // Always queue to local DB first
      const result = await queueSOSAlert(sosData);

      // Determine if we should send SMS
      const shouldSendSMS = sendMethod === 'sms' ||
        (sendMethod === 'auto' && (!isOnline || offlineDuration >= 5));

      if (shouldSendSMS && isMobile && hasEmergencyContacts) {
        // Send via native SMS
        sendSOSviaSMS(sosData, emergencyContacts);

        // Also queue for offline SMS fallback
        smsFallbackService.queueSOSAlert(sosData);

        toast.success('Opening SMS to send emergency alert!', 'SMS Sending');
      } else if (isOnline) {
        toast.success('Your SOS has been sent. Help is on the way!', 'SOS Sent');
      } else {
        // Queue for SMS fallback when offline
        smsFallbackService.queueSOSAlert(sosData);
        toast.info('SOS saved. Will send via SMS if offline continues.', 'SOS Queued');
      }

      setShowConfirm(false);
      setMessage('');
    } catch (error) {
      console.error('SOS error:', error);
      toast.error('Failed to send SOS. Please try again.', 'Error');
    } finally {
      setIsActivating(false);
    }
  }, [location, message, severity, queueSOSAlert, isOnline, offlineDuration, toast, sendMethod, isMobile, hasEmergencyContacts, emergencyContacts]);

  const sendDirectSMS = useCallback(() => {
    if (!location) {
      toast.error('Unable to get location. Please enable GPS.');
      return;
    }

    const settings = getUserSettings();
    const sosData = {
      latitude: location.latitude,
      longitude: location.longitude,
      message: message || 'Emergency SOS - Immediate assistance needed',
      severity,
      userName: settings.userName,
      userPhone: settings.userPhone
    };

    if (!hasEmergencyContacts) {
      toast.error('Please add emergency contacts in Settings first.');
      return;
    }

    // Haptic feedback
    if (navigator.vibrate) {
      navigator.vibrate([100, 50, 100, 50, 200]);
    }

    sendSOSviaSMS(sosData, emergencyContacts);
    toast.info('Opening SMS app to send SOS...');

    // Also save locally
    queueSOSAlert(sosData);
  }, [location, message, severity, hasEmergencyContacts, emergencyContacts, toast, queueSOSAlert]);

  const cancelSOS = useCallback(() => {
    setShowConfirm(false);
    setMessage('');
    setCountdown(null);
    if (navigator.vibrate) {
      navigator.vibrate(50);
    }
  }, []);

  const startCountdown = useCallback(() => {
    setCountdown(3);
    if (navigator.vibrate) {
      navigator.vibrate([100, 100, 100, 100, 100]);
    }
  }, []);

  // Force SMS send for pending SOS
  const forceSMSFallback = useCallback(() => {
    if (!location && pendingSOS.length === 0) {
      toast.error('No pending SOS alerts to send.');
      return;
    }

    const settings = getUserSettings();
    const sosData = pendingSOS.length > 0 ? pendingSOS[pendingSOS.length - 1] : {
      latitude: location?.latitude,
      longitude: location?.longitude,
      message: 'Emergency SOS',
      severity: 'high',
      userName: settings.userName,
      userPhone: settings.userPhone
    };

    if (!hasEmergencyContacts) {
      toast.error('Please add emergency contacts in Settings first.');
      return;
    }

    sendSOSviaSMS(sosData, emergencyContacts);
    toast.info('Opening SMS app to send SOS...');
  }, [location, pendingSOS, hasEmergencyContacts, emergencyContacts, toast]);

  const selectedSeverity = severityOptions.find(s => s.value === severity);

  return (
    <div style={{ textAlign: 'center' }}>
      {/* Main SOS Button */}
      {!showConfirm && (
        <div style={{ position: 'relative', display: 'inline-block' }}>
          {/* Pulse ring */}
          <div style={{
            position: 'absolute',
            inset: '-20px',
            borderRadius: '50%',
            background: 'var(--color-danger)',
            opacity: 0.1,
            animation: 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite'
          }} />

          <button
            onClick={handleSOSClick}
            disabled={isActivating}
            className={`sos-button ${isActivating ? 'activating' : ''}`}
            aria-label="Send SOS Emergency Alert"
          >
            SOS
          </button>

          <p style={{
            marginTop: 'var(--space-4)',
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-muted)'
          }}>
            Tap for emergency help
          </p>
        </div>
      )}

      {/* Confirmation Dialog */}
      {showConfirm && (
        <div
          className="card animate-scaleIn"
          style={{ maxWidth: '380px', margin: '0 auto' }}
        >
          {/* Header */}
          <div style={{
            padding: 'var(--space-4) var(--space-5)',
            background: 'linear-gradient(135deg, var(--color-danger), var(--color-danger-dark))',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)'
          }}>
            <Icons.AlertTriangle style={{ width: '24px', height: '24px' }} />
            <div>
              <h3 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
                Confirm Emergency
              </h3>
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', opacity: 0.9 }}>
                This will alert emergency responders
              </p>
            </div>
          </div>

          <div className="card-body" style={{ padding: 'var(--space-5)' }}>
            {/* Location Status */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              padding: 'var(--space-3)',
              background: location ? 'var(--color-success-light)' : 'var(--color-warning-light)',
              borderRadius: 'var(--radius-lg)',
              marginBottom: 'var(--space-4)'
            }}>
              <Icons.MapPin style={{
                width: '20px',
                height: '20px',
                color: location ? 'var(--color-success)' : 'var(--color-warning)'
              }} />
              <div style={{ flex: 1 }}>
                {locationLoading ? (
                  <span style={{ color: 'var(--color-text-secondary)' }}>
                    Getting your location...
                  </span>
                ) : location ? (
                  <>
                    <div style={{
                      fontSize: 'var(--text-sm)',
                      fontWeight: 500,
                      color: 'var(--color-success-dark)'
                    }}>
                      Location acquired
                    </div>
                    <div style={{
                      fontSize: 'var(--text-xs)',
                      color: 'var(--color-text-muted)',
                      fontFamily: 'var(--font-mono)'
                    }}>
                      {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
                    </div>
                  </>
                ) : (
                  <span style={{ color: 'var(--color-warning-dark)' }}>
                    Enable GPS for accurate location
                  </span>
                )}
              </div>
              {!location && !locationLoading && (
                <button
                  onClick={getCurrentLocation}
                  className="btn btn-sm btn-outline"
                >
                  Retry
                </button>
              )}
            </div>

            {/* Send Method Selection (for mobile devices) */}
            {isMobile && (
              <div style={{ marginBottom: 'var(--space-4)' }}>
                <label style={{
                  display: 'block',
                  marginBottom: 'var(--space-2)',
                  fontWeight: 600,
                  fontSize: 'var(--text-sm)'
                }}>
                  Send Method
                </label>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: 'var(--space-2)'
                }}>
                  <button
                    onClick={() => setSendMethod('auto')}
                    style={{
                      padding: 'var(--space-2)',
                      borderRadius: 'var(--radius-lg)',
                      border: `2px solid ${sendMethod === 'auto' ? 'var(--color-info)' : 'var(--color-border)'}`,
                      background: sendMethod === 'auto' ? 'var(--color-info-light)' : 'transparent',
                      cursor: 'pointer',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 500
                    }}
                  >
                    Auto
                  </button>
                  <button
                    onClick={() => setSendMethod('internet')}
                    style={{
                      padding: 'var(--space-2)',
                      borderRadius: 'var(--radius-lg)',
                      border: `2px solid ${sendMethod === 'internet' ? 'var(--color-success)' : 'var(--color-border)'}`,
                      background: sendMethod === 'internet' ? 'var(--color-success-light)' : 'transparent',
                      cursor: 'pointer',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 500
                    }}
                  >
                    <Icons.Wifi style={{ width: 12, height: 12, marginRight: 4, verticalAlign: 'middle' }} />
                    Internet
                  </button>
                  <button
                    onClick={() => setSendMethod('sms')}
                    style={{
                      padding: 'var(--space-2)',
                      borderRadius: 'var(--radius-lg)',
                      border: `2px solid ${sendMethod === 'sms' ? 'var(--color-warning)' : 'var(--color-border)'}`,
                      background: sendMethod === 'sms' ? 'var(--color-warning-light)' : 'transparent',
                      cursor: 'pointer',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 500
                    }}
                  >
                    <Icons.Message style={{ width: 12, height: 12, marginRight: 4, verticalAlign: 'middle' }} />
                    SMS
                  </button>
                </div>
                <p style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-muted)',
                  marginTop: 'var(--space-1)'
                }}>
                  {sendMethod === 'auto' && 'Auto: Uses internet when online, SMS when offline'}
                  {sendMethod === 'internet' && 'Internet: Send via app (requires connection)'}
                  {sendMethod === 'sms' && 'SMS: Send directly via your phone\'s SMS app'}
                </p>
              </div>
            )}

            {/* Emergency Contacts Warning */}
            {sendMethod === 'sms' && !hasEmergencyContacts && (
              <div style={{
                padding: 'var(--space-3)',
                background: 'var(--color-danger-light)',
                borderRadius: 'var(--radius-lg)',
                marginBottom: 'var(--space-4)',
                fontSize: 'var(--text-sm)',
                color: 'var(--color-danger-dark)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <Icons.AlertTriangle style={{ width: 16, height: 16 }} />
                  <span>No emergency contacts set. Go to Settings to add contacts.</span>
                </div>
              </div>
            )}

            {/* Severity Selection */}
            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label style={{
                display: 'block',
                marginBottom: 'var(--space-2)',
                fontWeight: 600,
                fontSize: 'var(--text-sm)'
              }}>
                Emergency Level
              </label>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: 'var(--space-2)'
              }}>
                {severityOptions.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setSeverity(opt.value)}
                    style={{
                      padding: 'var(--space-3)',
                      borderRadius: 'var(--radius-lg)',
                      border: `2px solid ${severity === opt.value ? opt.color : 'var(--color-border)'}`,
                      background: severity === opt.value ? `${opt.color}15` : 'var(--color-surface)',
                      cursor: 'pointer',
                      transition: 'all var(--transition-fast)',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-2)',
                      marginBottom: '2px'
                    }}>
                      <div style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background: opt.color
                      }} />
                      <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                        {opt.label}
                      </span>
                    </div>
                    <div style={{
                      fontSize: 'var(--text-xs)',
                      color: 'var(--color-text-muted)'
                    }}>
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Message */}
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={{
                display: 'block',
                marginBottom: 'var(--space-2)',
                fontWeight: 600,
                fontSize: 'var(--text-sm)'
              }}>
                Details <span style={{ color: 'var(--color-text-muted)', fontWeight: 400 }}>(optional)</span>
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your emergency situation..."
                rows={3}
                style={{
                  resize: 'none',
                  fontSize: 'var(--text-sm)'
                }}
              />
            </div>

            {/* Countdown Display */}
            {countdown !== null && (
              <div style={{
                textAlign: 'center',
                padding: 'var(--space-4)',
                background: 'var(--color-danger-light)',
                borderRadius: 'var(--radius-lg)',
                marginBottom: 'var(--space-4)'
              }}>
                <div style={{
                  fontSize: 'var(--text-4xl)',
                  fontWeight: 800,
                  color: 'var(--color-danger)'
                }}>
                  {countdown}
                </div>
                <div style={{
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-danger-dark)'
                }}>
                  Sending SOS...
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <button
                onClick={cancelSOS}
                className="btn btn-outline btn-block"
              >
                Cancel
              </button>
              <button
                onClick={countdown !== null ? sendSOS : startCountdown}
                disabled={!location || isActivating || (sendMethod === 'sms' && !hasEmergencyContacts)}
                className="btn btn-danger btn-block"
                style={{ fontWeight: 700 }}
              >
                {isActivating ? (
                  <>
                    <div className="spinner" style={{
                      width: '16px',
                      height: '16px',
                      borderColor: 'rgba(255,255,255,0.3)',
                      borderTopColor: 'white'
                    }} />
                    Sending...
                  </>
                ) : countdown !== null ? (
                  'SEND NOW'
                ) : (
                  <>
                    {sendMethod === 'sms' && <Icons.Message style={{ width: 16, height: 16 }} />}
                    SEND SOS
                  </>
                )}
              </button>
            </div>

            {/* Direct SMS Button */}
            {isMobile && hasEmergencyContacts && sendMethod !== 'sms' && (
              <button
                onClick={sendDirectSMS}
                disabled={!location}
                className="btn btn-outline btn-block"
                style={{
                  marginTop: 'var(--space-3)',
                  color: 'var(--color-warning-dark)',
                  borderColor: 'var(--color-warning)'
                }}
              >
                <Icons.Message style={{ width: 16, height: 16 }} />
                Also Send via SMS
              </button>
            )}
          </div>
        </div>
      )}

      {/* SMS Fallback Button (when offline too long) */}
      {!showConfirm && !isOnline && isMobile && hasEmergencyContacts && (
        <button
          onClick={forceSMSFallback}
          className="btn btn-warning animate-slideUp"
          style={{ marginTop: 'var(--space-5)' }}
        >
          <Icons.Message style={{ width: '18px', height: '18px' }} />
          Send SOS via SMS
        </button>
      )}

      {/* No Emergency Contacts Warning */}
      {!showConfirm && !hasEmergencyContacts && isMobile && (
        <div style={{
          marginTop: 'var(--space-4)',
          padding: 'var(--space-3)',
          background: 'var(--color-warning-light)',
          borderRadius: 'var(--radius-lg)',
          fontSize: 'var(--text-sm)',
          maxWidth: '300px',
          margin: 'var(--space-4) auto 0'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
            <Icons.AlertTriangle style={{ width: 16, height: 16, color: 'var(--color-warning)' }} />
            <strong>Setup Required</strong>
          </div>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
            Add emergency contacts in Settings to enable SMS alerts when offline.
          </p>
        </div>
      )}

      {/* SMS Help Button */}
      {!showConfirm && (
        <button
          onClick={() => setShowSMSHelp(true)}
          style={{
            marginTop: 'var(--space-4)',
            padding: 'var(--space-2) var(--space-3)',
            background: 'transparent',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-full)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)'
          }}
        >
          <Icons.Info style={{ width: 14, height: 14 }} />
          How does SMS work?
        </button>
      )}

      {/* SMS Help Modal */}
      {showSMSHelp && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 'var(--space-4)'
          }}
          onClick={() => setShowSMSHelp(false)}
        >
          <div
            className="card animate-scaleIn"
            style={{ maxWidth: '400px', width: '100%' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{
              padding: 'var(--space-4) var(--space-5)',
              borderBottom: '1px solid var(--color-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h3 style={{ margin: 0 }}>How SMS Alerts Work</h3>
              <button
                onClick={() => setShowSMSHelp(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 'var(--space-1)'
                }}
              >
                <Icons.X style={{ width: 20, height: 20, color: 'var(--color-text-muted)' }} />
              </button>
            </div>

            <div style={{ padding: 'var(--space-5)' }}>
              {/* Step 1 */}
              <div style={{
                display: 'flex',
                gap: 'var(--space-3)',
                marginBottom: 'var(--space-4)'
              }}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: 'var(--color-info-light)',
                  color: 'var(--color-info)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  flexShrink: 0
                }}>1</div>
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 'var(--space-1)' }}>
                    Opens Your SMS App
                  </div>
                  <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                    When you send an SOS via SMS, it opens your phone's native messaging app with the emergency message pre-filled.
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div style={{
                display: 'flex',
                gap: 'var(--space-3)',
                marginBottom: 'var(--space-4)'
              }}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: 'var(--color-warning-light)',
                  color: 'var(--color-warning)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  flexShrink: 0
                }}>2</div>
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 'var(--space-1)' }}>
                    You Must Press Send
                  </div>
                  <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                    For security, the SMS is not sent automatically. You need to tap the <strong>Send</strong> button in your SMS app.
                  </p>
                </div>
              </div>

              {/* Step 3 */}
              <div style={{
                display: 'flex',
                gap: 'var(--space-3)',
                marginBottom: 'var(--space-4)'
              }}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: 'var(--color-success-light)',
                  color: 'var(--color-success)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  flexShrink: 0
                }}>3</div>
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 'var(--space-1)' }}>
                    Works Without Internet
                  </div>
                  <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                    SMS works even when you have no internet - as long as you have cellular signal.
                  </p>
                </div>
              </div>

              {/* Important Note */}
              <div style={{
                padding: 'var(--space-3)',
                background: 'var(--color-danger-light)',
                borderRadius: 'var(--radius-lg)',
                marginBottom: 'var(--space-4)'
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                  marginBottom: 'var(--space-2)',
                  color: 'var(--color-danger)'
                }}>
                  <Icons.AlertTriangle style={{ width: 16, height: 16 }} />
                  <strong style={{ fontSize: 'var(--text-sm)' }}>Desktop Users</strong>
                </div>
                <p style={{
                  margin: 0,
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)'
                }}>
                  SMS sending only works on mobile devices. On desktop/laptop, use the Internet method.
                </p>
              </div>

              <button
                onClick={() => setShowSMSHelp(false)}
                className="btn btn-primary btn-block"
              >
                Got it!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SOSButton;
