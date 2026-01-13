import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/indexedDB';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useOfflineQueue } from '../hooks/useOfflineQueue';
import { useToast } from '../components/Toast';
import { Navigation, Header } from '../components/Navigation';
import { Icons } from '../components/Icons';
import { canSendSMS, sendSMSNative } from '../services/nativeSMS';

export function Settings() {
  const navigate = useNavigate();
  const toast = useToast();

  const [userName, setUserName] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [emergencyContacts, setEmergencyContacts] = useState(['']);
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [smsFallbackMinutes, setSmsFallbackMinutes] = useState(5);
  const [dbStats, setDbStats] = useState(null);
  const [saving, setSaving] = useState(false);

  const { isOnline } = useNetworkStatus();
  const { syncNow, pendingCount, syncing } = useOfflineQueue();

  const isMobile = canSendSMS();

  // Load saved settings
  useEffect(() => {
    const saved = localStorage.getItem('disasterComm_settings');
    if (saved) {
      const settings = JSON.parse(saved);
      setUserName(settings.userName || '');
      setUserPhone(settings.userPhone || '');

      // Handle both old single contact and new multiple contacts
      const contacts = settings.emergencyContacts || [];
      if (settings.emergencyContact && !contacts.includes(settings.emergencyContact)) {
        contacts.unshift(settings.emergencyContact);
      }
      setEmergencyContacts(contacts.length > 0 ? contacts : ['']);

      setSmsEnabled(settings.smsEnabled !== false);
      setSmsFallbackMinutes(settings.smsFallbackMinutes || 5);
    }
    updateDbStats();
  }, []);

  const updateDbStats = async () => {
    const sosCount = await db.sosAlerts.count();
    const msgCount = await db.messages.count();
    const cachedAlerts = await db.cachedAlerts.count();
    const cachedMessages = await db.cachedMessages.count();

    setDbStats({
      sosAlerts: sosCount,
      messages: msgCount,
      cachedAlerts,
      cachedMessages
    });
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      // Filter out empty contacts
      const validContacts = emergencyContacts.filter(c => c.trim());

      const settings = {
        userName,
        userPhone,
        emergencyContact: validContacts[0] || '',
        emergencyContacts: validContacts,
        smsEnabled,
        smsFallbackMinutes
      };
      localStorage.setItem('disasterComm_settings', JSON.stringify(settings));
      toast.success('Settings saved successfully');
    } catch (error) {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const addEmergencyContact = () => {
    if (emergencyContacts.length < 5) {
      setEmergencyContacts([...emergencyContacts, '']);
    }
  };

  const removeEmergencyContact = (index) => {
    if (emergencyContacts.length > 1) {
      setEmergencyContacts(emergencyContacts.filter((_, i) => i !== index));
    }
  };

  const updateEmergencyContact = (index, value) => {
    const updated = [...emergencyContacts];
    updated[index] = value;
    setEmergencyContacts(updated);
  };

  const testSMS = () => {
    const validContacts = emergencyContacts.filter(c => c.trim());
    if (validContacts.length === 0) {
      toast.error('Please add at least one emergency contact');
      return;
    }

    const testMessage = `[TEST] DisasterComm SMS test from ${userName || 'User'}. If you receive this, SMS alerts are working!`;
    sendSMSNative(validContacts[0], testMessage);
    toast.info('Opening SMS app...');
  };

  const clearLocalData = async () => {
    if (!window.confirm('This will clear all local data including pending messages. Continue?')) {
      return;
    }

    try {
      await db.sosAlerts.clear();
      await db.messages.clear();
      await db.cachedAlerts.clear();
      await db.cachedMessages.clear();
      await db.syncMeta.clear();
      await updateDbStats();
      toast.success('Local data cleared');
    } catch (error) {
      toast.error('Failed to clear data');
    }
  };

  const handleManualSync = async () => {
    const result = await syncNow();
    if (result.success) {
      toast.success(`Synced ${result.synced || 0} items`);
    } else {
      toast.error(result.error || result.reason || 'Sync failed');
    }
  };

  const SettingSection = ({ title, icon: Icon, children }) => (
    <section className="card" style={{ marginBottom: 'var(--space-4)' }}>
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {Icon && <Icon style={{ width: '18px', height: '18px', color: 'var(--color-text-muted)' }} />}
          <h2 style={{ margin: 0, fontSize: 'var(--text-base)', fontWeight: 600 }}>{title}</h2>
        </div>
      </div>
      <div className="card-body">{children}</div>
    </section>
  );

  const StatBox = ({ label, value, icon: Icon }) => (
    <div style={{
      padding: 'var(--space-3)',
      background: 'var(--color-bg-secondary)',
      borderRadius: 'var(--radius-lg)',
      textAlign: 'center'
    }}>
      {Icon && <Icon style={{ width: '20px', height: '20px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-1)' }} />}
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-1)' }}>
        {label}
      </div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>{value}</div>
    </div>
  );

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--color-bg)',
      paddingBottom: '80px'
    }}>
      {/* Header */}
      <Header
        title="Settings"
        showBack
        onBack={() => navigate('/')}
      />

      <main style={{
        padding: 'var(--space-4)',
        maxWidth: '600px',
        margin: '0 auto'
      }}>
        {/* Profile Section */}
        <SettingSection title="Profile" icon={Icons.User}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div>
              <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                marginBottom: 'var(--space-2)',
                fontSize: 'var(--text-sm)',
                fontWeight: 500,
                color: 'var(--color-text-secondary)'
              }}>
                Your Name
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Enter your name"
              />
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-1)' }}>
                This will be included in your SOS alerts
              </p>
            </div>

            <div>
              <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                marginBottom: 'var(--space-2)',
                fontSize: 'var(--text-sm)',
                fontWeight: 500,
                color: 'var(--color-text-secondary)'
              }}>
                Your Phone Number
              </label>
              <input
                type="tel"
                value={userPhone}
                onChange={(e) => setUserPhone(e.target.value)}
                placeholder="+1 234 567 8900"
              />
            </div>
          </div>
        </SettingSection>

        {/* Emergency SMS Contacts Section */}
        <SettingSection title="Emergency SMS Contacts" icon={Icons.Phone}>
          <div style={{
            padding: 'var(--space-3)',
            background: 'var(--color-warning-light)',
            borderRadius: 'var(--radius-lg)',
            marginBottom: 'var(--space-4)',
            fontSize: 'var(--text-sm)'
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-2)' }}>
              <Icons.AlertTriangle style={{ width: '16px', height: '16px', color: 'var(--color-warning)', flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Important:</strong> These contacts will receive SMS alerts when you send an SOS,
                especially when you're offline and can't reach the internet.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {emergencyContacts.map((contact, index) => (
              <div key={index} style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <div style={{ flex: 1 }}>
                  <input
                    type="tel"
                    value={contact}
                    onChange={(e) => updateEmergencyContact(index, e.target.value)}
                    placeholder={`Emergency contact ${index + 1}`}
                  />
                </div>
                {emergencyContacts.length > 1 && (
                  <button
                    onClick={() => removeEmergencyContact(index)}
                    className="btn btn-outline"
                    style={{ padding: 'var(--space-2)', color: 'var(--color-danger)' }}
                  >
                    <Icons.Trash style={{ width: '16px', height: '16px' }} />
                  </button>
                )}
              </div>
            ))}

            {emergencyContacts.length < 5 && (
              <button
                onClick={addEmergencyContact}
                className="btn btn-outline btn-block"
              >
                <Icons.Plus style={{ width: '16px', height: '16px' }} />
                Add Another Contact
              </button>
            )}
          </div>

          {/* SMS Test Button */}
          {isMobile && (
            <button
              onClick={testSMS}
              className="btn btn-outline btn-block"
              style={{ marginTop: 'var(--space-4)' }}
            >
              <Icons.Message style={{ width: '16px', height: '16px' }} />
              Send Test SMS
            </button>
          )}
        </SettingSection>

        {/* SMS Settings Section */}
        <SettingSection title="SMS Fallback Settings" icon={Icons.Message}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {/* Enable SMS Toggle */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 'var(--space-3)',
              background: 'var(--color-bg-secondary)',
              borderRadius: 'var(--radius-lg)'
            }}>
              <div>
                <div style={{ fontWeight: 500, fontSize: 'var(--text-sm)' }}>Enable SMS Fallback</div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                  Automatically send SMS when offline
                </div>
              </div>
              <label style={{ position: 'relative', display: 'inline-block', width: 48, height: 26 }}>
                <input
                  type="checkbox"
                  checked={smsEnabled}
                  onChange={(e) => setSmsEnabled(e.target.checked)}
                  style={{ opacity: 0, width: 0, height: 0 }}
                />
                <span style={{
                  position: 'absolute',
                  cursor: 'pointer',
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: smsEnabled ? 'var(--color-success)' : 'var(--color-border-dark)',
                  borderRadius: 26,
                  transition: '0.3s'
                }}>
                  <span style={{
                    position: 'absolute',
                    content: '',
                    height: 20,
                    width: 20,
                    left: smsEnabled ? 24 : 3,
                    bottom: 3,
                    background: 'white',
                    borderRadius: '50%',
                    transition: '0.3s',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                  }} />
                </span>
              </label>
            </div>

            {/* Fallback Timer */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: 'var(--space-2)',
                fontSize: 'var(--text-sm)',
                fontWeight: 500,
                color: 'var(--color-text-secondary)'
              }}>
                Auto-trigger SMS after being offline for:
              </label>
              <select
                value={smsFallbackMinutes}
                onChange={(e) => setSmsFallbackMinutes(Number(e.target.value))}
                style={{ width: '100%' }}
              >
                <option value={1}>1 minute</option>
                <option value={2}>2 minutes</option>
                <option value={5}>5 minutes</option>
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes</option>
              </select>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-1)' }}>
                If you send an SOS while offline, SMS will be triggered after this duration
              </p>
            </div>

            {/* Device Support Info */}
            <div style={{
              padding: 'var(--space-3)',
              background: isMobile ? 'var(--color-success-light)' : 'var(--color-bg-secondary)',
              borderRadius: 'var(--radius-lg)',
              fontSize: 'var(--text-sm)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                {isMobile ? (
                  <>
                    <Icons.Check style={{ width: '16px', height: '16px', color: 'var(--color-success)' }} />
                    <span style={{ color: 'var(--color-success)' }}>Your device supports SMS sending</span>
                  </>
                ) : (
                  <>
                    <Icons.AlertTriangle style={{ width: '16px', height: '16px', color: 'var(--color-text-muted)' }} />
                    <span style={{ color: 'var(--color-text-muted)' }}>SMS sending works on mobile devices only</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </SettingSection>

        {/* Save Button */}
        <button
          onClick={saveSettings}
          disabled={saving}
          className="btn btn-primary btn-block btn-lg"
          style={{ marginBottom: 'var(--space-4)' }}
        >
          {saving ? (
            <>
              <div className="spinner" style={{ width: '16px', height: '16px', borderColor: 'rgba(255,255,255,0.3)', borderTopColor: 'white' }} />
              Saving...
            </>
          ) : (
            <>
              <Icons.Check style={{ width: '16px', height: '16px' }} />
              Save All Settings
            </>
          )}
        </button>

        {/* Sync Section */}
        <SettingSection title="Data Sync" icon={Icons.Sync}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            padding: 'var(--space-3)',
            background: isOnline ? 'var(--color-success-light)' : 'var(--color-danger-light)',
            borderRadius: 'var(--radius-lg)',
            marginBottom: 'var(--space-4)'
          }}>
            <div style={{
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              background: isOnline ? 'var(--color-success)' : 'var(--color-danger)'
            }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                {isOnline ? 'Connected' : 'Offline'}
              </div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                {pendingCount} items pending sync
              </div>
            </div>
            {isOnline && pendingCount > 0 && (
              <button
                onClick={handleManualSync}
                disabled={syncing}
                className="btn btn-sm btn-success"
              >
                {syncing ? (
                  <div className="spinner" style={{ width: '14px', height: '14px' }} />
                ) : (
                  <Icons.Sync style={{ width: '14px', height: '14px' }} />
                )}
                Sync
              </button>
            )}
          </div>

          <p style={{
            margin: 0,
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-muted)'
          }}>
            Your data syncs automatically when you're online. When offline, SOS alerts will be sent via SMS.
          </p>
        </SettingSection>

        {/* Storage Section */}
        <SettingSection title="Local Storage" icon={Icons.Activity}>
          {dbStats && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 'var(--space-3)',
              marginBottom: 'var(--space-4)'
            }}>
              <StatBox label="SOS Alerts" value={dbStats.sosAlerts} icon={Icons.AlertTriangle} />
              <StatBox label="Messages" value={dbStats.messages} icon={Icons.Message} />
              <StatBox label="Cached Alerts" value={dbStats.cachedAlerts} icon={Icons.Bell} />
              <StatBox label="Cached Messages" value={dbStats.cachedMessages} icon={Icons.Activity} />
            </div>
          )}

          <button
            onClick={clearLocalData}
            className="btn btn-outline btn-block"
            style={{ color: 'var(--color-danger)' }}
          >
            <Icons.Trash style={{ width: '16px', height: '16px' }} />
            Clear Local Data
          </button>
        </SettingSection>

        {/* About Section */}
        <SettingSection title="About" icon={Icons.Shield}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-4)'
          }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: 'var(--radius-lg)',
              background: 'linear-gradient(135deg, var(--color-danger), #b91c1c)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Icons.Shield style={{ width: '24px', height: '24px', color: 'white' }} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 'var(--text-lg)' }}>DisasterComm</div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                Version 1.0.0
              </div>
            </div>
          </div>

          <p style={{
            margin: 0,
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.6
          }}>
            Offline-first emergency communication app with SMS fallback.
            Your SOS alerts are sent via SMS when you're offline, ensuring help can reach you even without internet.
          </p>
        </SettingSection>
      </main>

      {/* Bottom Navigation */}
      <Navigation />
    </div>
  );
}

export default Settings;
