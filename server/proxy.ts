import express from 'express';
import cors from 'cors';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config({ debug: true });

const app = express();
const PORT = 3001;

const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
const JIRA_USERNAME = process.env.JIRA_USERNAME;
const JIRA_PASSWORD = process.env.JIRA_PASSWORD;

if (!JIRA_BASE_URL || !JIRA_USERNAME || !JIRA_PASSWORD) {
  console.error('❌ Missing required environment variables');
  console.error('Please ensure JIRA_BASE_URL, JIRA_USERNAME, and JIRA_PASSWORD are set in .env');
  process.exit(1);
}

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Proxy server is running' });
});

// Quick auth check: proxies Jira's /rest/api/2/myself to validate credentials
app.get('/rest/_auth', async (req, res) => {
  try {
    const authString = Buffer.from(`${JIRA_USERNAME}:${JIRA_PASSWORD}`).toString('base64');
    const maskedAuth = `Basic ${authString.substring(0, 10)}...`;

    const response = await axios.get(`${JIRA_BASE_URL}/rest/api/2/myself`, {
      headers: {
        Authorization: `Basic ${authString}`,
        Accept: 'application/json',
      },
      validateStatus: () => true,
    });

    const headers = response.headers as Record<string, any>;
    const authHeaders = {
      'www-authenticate': headers['www-authenticate'] || headers['WWW-Authenticate'],
      'x-seraph-loginreason': headers['x-seraph-loginreason'] || headers['X-Seraph-LoginReason'],
    };

    res.status(response.status).json({
      status: response.status,
      ok: response.status === 200,
      authSent: !!authString,
      maskedAuthorization: maskedAuth,
      authHeaders,
      data: response.data && typeof response.data === 'object' ? { type: typeof response.data } : (typeof response.data === 'string' ? response.data.substring(0, 500) + '...' : response.data),
    });
  } catch (error: any) {
    console.error('Auth check failed:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Proxy all /rest requests to Jira
// Use req.originalUrl so the forwarded request keeps the `/rest` prefix
app.use('/rest', async (req, res) => {
  const forwardedPath = req.originalUrl || req.url; // originalUrl includes the mount path
  const targetUrl = `${JIRA_BASE_URL}${forwardedPath}`;

  console.log('Proxying request:', req.method, targetUrl, '(req.url=', req.url, 'originalUrl=', req.originalUrl, ')');

  try {
    const authString = Buffer.from(`${JIRA_USERNAME}:${JIRA_PASSWORD}`).toString('base64');

    const outgoingHeaders: Record<string, string> = {
      Authorization: `Basic ${authString}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Atlassian-Token': 'no-check',
    };

    // Masked Authorization for safe logging
    const maskedAuth = outgoingHeaders.Authorization
      ? `${outgoingHeaders.Authorization.substring(0, 10)}...` // show small prefix only
      : 'none';

    console.log('Forwarding with Authorization:', maskedAuth);

    const response = await axios({
      method: req.method as any,
      url: targetUrl,
      headers: outgoingHeaders,
      data: req.body,
      params: req.query,
      validateStatus: () => true,
    });

    console.log('Response status:', response.status);

    if (response.status >= 400) {
      console.error('Error response status:', response.status);
      // For 401/403, log a few useful response headers for diagnosis (non-sensitive)
      if (response.status === 401 || response.status === 403) {
        const headers = response.headers as Record<string, any>;
        const interesting = {
          'www-authenticate': headers['www-authenticate'] || headers['WWW-Authenticate'],
          'x-seraph-loginreason': headers['x-seraph-loginreason'] || headers['X-Seraph-LoginReason'],
          'x-ausername': headers['x-ausername'] || headers['X-AUSERNAME'],
        };
        console.error('Auth-related response headers:', interesting);
      }
      console.error('Error response data:', typeof response.data === 'string' ? response.data.substring(0, 500) + '...' : response.data);
    }

    res.status(response.status).json(response.data);
  } catch (error: any) {
    console.error('Proxy error:', error.message);
    if (error.response) {
      console.error('Error response:', error.response.status, error.response.data);
      res.status(error.response.status).json({
        error: error.message,
        details: error.response.data
      });
    } else {
      res.status(500).json({
        error: 'Proxy request failed',
        message: error.message
      });
    }
  }
});

app.listen(PORT, () => {
  console.log(`✅ Proxy server running on http://localhost:${PORT}`);
  console.log(`📡 Forwarding requests to: ${JIRA_BASE_URL}`);
  console.log(`👤 Using username: ${JIRA_USERNAME}`);
});