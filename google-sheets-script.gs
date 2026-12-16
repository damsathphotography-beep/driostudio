/**
 * DRIO Studio — Google Sheets Auto-Recorder + Income Dashboard + Customer Email Sender
 *
 * HOW TO SETUP (Takes 2 minutes):
 * 1. Open https://sheets.google.com and create a new spreadsheet named "DRIO Studio Orders & Income".
 * 2. In the menu bar, click: Extensions -> Apps Script.
 * 3. Delete any existing code in Code.gs and paste ALL of this code.
 * 4. Click Save (Ctrl+S).
 * 5. Click Deploy -> New deployment -> Web app (Execute as: "Me", Who has access: "Anyone").
 * 6. Authorize access (allows Sheet writing + sending confirmation emails to customers from your Gmail).
 * 7. Copy the Web app URL (/exec) and paste it into js/data.js (googleSheetWebhookUrl).
 */

const ORDERS_SHEET_NAME = 'Orders_Rentals';
const SHOOTS_SHEET_NAME = 'Shoot_Bookings';
const CUSTOMERS_SHEET_NAME = 'Customers_Signups';
const INCOME_SHEET_NAME = 'Income_Summary';

const ORDER_HEADERS = [
  'Timestamp (LK)',
  'Order ID',
  'Order Type',
  'Customer Name',
  'Phone / WhatsApp',
  'Customer Email',
  'NIC / ID Number',
  'ID Photo Status',
  'Pickup / Delivery',
  'Buy & Print Items',
  'Rent Items',
  'Rent Start',
  'Rent Return',
  'Rent Days',
  'Buy Total (LKR)',
  'Rent Total (LKR)',
  'Grand Total (LKR)',
  'Notes',
  'Status'
];

const SHOOT_HEADERS = [
  'Timestamp (LK)',
  'Booking ID',
  'Customer Name',
  'Phone / WhatsApp',
  'Customer Email',
  'Shoot Category / Package',
  'Preferred Date',
  'Location',
  'Package Price (LKR)',
  'Notes',
  'Status'
];

const CUSTOMER_HEADERS = [
  'Timestamp (LK)',
  'Customer ID',
  'Sign-Up Method',
  'Full Name',
  'Phone / WhatsApp',
  'Email / Facebook',
  'NIC / ID Number',
  'ID Photo Uploaded',
  'Address',
  'Postal Code',
  'Account Status'
];

function getOrCreateSheet(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
    sheet.appendRow(headers);

    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange
      .setBackground('#111216')
      .setFontColor('#f5c451')
      .setFontWeight('bold')
      .setHorizontalAlignment('left');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  }
  return sheet;
}

function ensureIncomeDashboard(ss) {
  getOrCreateSheet(ss, ORDERS_SHEET_NAME, ORDER_HEADERS);
  getOrCreateSheet(ss, SHOOTS_SHEET_NAME, SHOOT_HEADERS);
  getOrCreateSheet(ss, CUSTOMERS_SHEET_NAME, CUSTOMER_HEADERS);

  let dash = ss.getSheetByName(INCOME_SHEET_NAME);
  if (!dash) {
    dash = ss.insertSheet(INCOME_SHEET_NAME, 0);
    dash.getRange('A1:B1').setValues([['DRIO Studio — Live Income Dashboard', 'Amount / Count']]);
    dash.getRange('A1:B1')
      .setBackground('#111216')
      .setFontColor('#f5c451')
      .setFontWeight('bold');

    dash.getRange('A2:B10').setValues([
      ['Buy, Frames & Thank You Cards Income (LKR)', '=SUMIF(Orders_Rentals!C2:C, "<>TEST SYNC", Orders_Rentals!O2:O)'],
      ['Camera & Gear Rental Income (LKR)', '=SUMIF(Orders_Rentals!C2:C, "<>TEST SYNC", Orders_Rentals!P2:P)'],
      ['Orders & Rentals Combined Total (LKR)', '=B2+B3'],
      ['Photoshoot Bookings Income (LKR)', '=SUM(Shoot_Bookings!I2:I)'],
      ['GRAND TOTAL STUDIO INCOME (LKR)', '=B4+B5'],
      ['Total Orders & Rentals Count', '=COUNTIFS(Orders_Rentals!B2:B, "<>", Orders_Rentals!C2:C, "<>TEST SYNC")'],
      ['Total Photoshoot Bookings Count', '=COUNTA(Shoot_Bookings!B2:B)'],
      ['Registered Customers Count', '=COUNTA(Customers_Signups!B2:B)'],
      ['Last Auto-Updated (LK)', '']
    ]);

    dash.getRange('B2:B6').setNumberFormat('"LKR "#,##0');
    dash.getRange('B7:B9').setNumberFormat('#,##0');
    dash.getRange('A6:B6')
      .setBackground('#fef3c7')
      .setFontWeight('bold');
    dash.setFrozenRows(1);
    dash.setColumnWidth(1, 340);
    dash.setColumnWidth(2, 220);
  }
  dash.getRange('B10').setValue(Utilities.formatDate(new Date(), 'Asia/Colombo', 'yyyy-MM-dd HH:mm:ss'));
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function trySendCustomerEmail(toEmail, subject, htmlBody) {
  if (!isValidEmail(toEmail)) return false;
  try {
    MailApp.sendEmail({
      to: toEmail.trim(),
      subject: subject,
      htmlBody: htmlBody,
      name: 'DRIO Studio — Embilipitiya'
    });
    return true;
  } catch (err) {
    return false;
  }
}

function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true,
      service: 'DRIO Studio Google Sheet & Email API',
      timestamp: new Date().toISOString()
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(rawBody);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const now = Utilities.formatDate(new Date(), 'Asia/Colombo', 'yyyy-MM-dd HH:mm:ss');
    let emailSent = false;

    if (data.recordType === 'CUSTOMER_SIGNUP') {
      const sheet = getOrCreateSheet(ss, CUSTOMERS_SHEET_NAME, CUSTOMER_HEADERS);
      sheet.appendRow([
        now,
        data.customerId || '',
        data.signupMethod || 'SMS',
        data.fullName || '',
        data.phone || '',
        data.email || data.contactIdentifier || '',
        data.nicNumber || '-',
        data.idPhotoUploaded ? 'Yes' : 'No',
        data.address || '',
        data.postalCode || '',
        data.accountStatus || 'Pending'
      ]);
      sheet.autoResizeColumns(1, CUSTOMER_HEADERS.length);

      const targetEmail = data.email || data.contactIdentifier;
      emailSent = trySendCustomerEmail(
        targetEmail,
        'Welcome to DRIO Studio — Account Created!',
        '<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:12px;">' +
          '<h2 style="color:#b47209;margin-top:0;">Welcome to DRIO Studio!</h2>' +
          '<p>Hi <strong>' + (data.fullName || 'Customer') + '</strong>,</p>' +
          '<p>Your DRIO Studio account has been created successfully.</p>' +
          '<p><strong>Phone:</strong> ' + (data.phone || '-') + '<br>' +
          '<strong>Delivery Address:</strong> ' + (data.address || '-') + ' ' + (data.postalCode || '') + '</p>' +
          '<p>You can now easily buy or rent cameras, lenses, flashes, photo frames &amp; custom thank you cards.</p>' +
          '<p style="margin-top:20px;color:#4b5563;">DRIO Studio • 898, 5th Mile Post, Panamura, Embilipitiya<br>WhatsApp: 077 581 8552</p>' +
        '</div>'
      );
    } else if (data.recordType === 'SHOOT_BOOKING') {
      const sheet = getOrCreateSheet(ss, SHOOTS_SHEET_NAME, SHOOT_HEADERS);
      sheet.appendRow([
        now,
        data.orderId || '',
        data.customerName || '',
        data.customerPhone || '',
        data.customerEmail || '-',
        data.shootPackage || '',
        data.shootDate || '',
        data.shootLocation || '',
        Number(data.totalLkr || 0),
        data.notes || '',
        data.status || 'New Inquiry'
      ]);
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow, 9).setNumberFormat('#,##0');
      sheet.autoResizeColumns(1, SHOOT_HEADERS.length);

      emailSent = trySendCustomerEmail(
        data.customerEmail,
        'DRIO Studio Photoshoot Booking Received (' + (data.orderId || '') + ')',
        '<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:12px;">' +
          '<h2 style="color:#b47209;margin-top:0;">Photoshoot Inquiry Received</h2>' +
          '<p>Hi <strong>' + (data.customerName || '') + '</strong>, thank you for booking with DRIO Studio!</p>' +
          '<p><strong>Booking ID:</strong> ' + (data.orderId || '') + '<br>' +
          '<strong>Package:</strong> ' + (data.shootPackage || '') + '<br>' +
          '<strong>Date:</strong> ' + (data.shootDate || '') + '<br>' +
          '<strong>Location:</strong> ' + (data.shootLocation || '') + '</p>' +
          '<p>Sandaru Damsath will confirm your schedule shortly via WhatsApp (077 581 8552).</p>' +
        '</div>'
      );
    } else {
      const sheet = getOrCreateSheet(ss, ORDERS_SHEET_NAME, ORDER_HEADERS);
      sheet.appendRow([
        now,
        data.orderId || '',
        data.orderType || 'ORDER',
        data.customerName || '',
        data.customerPhone || '',
        data.customerEmail || '-',
        data.customerNic || '-',
        data.idPhotoStatus || '-',
        data.fulfillment || '',
        data.buyItemsSummary || '-',
        data.rentItemsSummary || '-',
        data.rentStartDate || '-',
        data.rentEndDate || '-',
        Number(data.rentDays || 0),
        Number(data.buySubtotal || 0),
        Number(data.rentSubtotal || 0),
        Number(data.totalLkr || 0),
        data.notes || '',
        data.status || 'Sent to WhatsApp'
      ]);
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow, 15, 1, 3).setNumberFormat('#,##0');
      sheet.autoResizeColumns(1, ORDER_HEADERS.length);

      if (data.orderType !== 'TEST SYNC') {
        emailSent = trySendCustomerEmail(
          data.customerEmail,
          'DRIO Studio ' + (data.orderType || 'Order') + ' Confirmation (' + (data.orderId || '') + ')',
          '<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:12px;">' +
            '<h2 style="color:#b47209;margin-top:0;">DRIO Studio Order Confirmation</h2>' +
            '<p>Hi <strong>' + (data.customerName || '') + '</strong>, we received your order!</p>' +
            '<p><strong>Order ID:</strong> ' + (data.orderId || '') + '<br>' +
            '<strong>Type:</strong> ' + (data.orderType || '') + '<br>' +
            (data.buyItemsSummary && data.buyItemsSummary !== '-' ? '<strong>Buy / Print Items:</strong> ' + data.buyItemsSummary + '<br>' : '') +
            (data.rentItemsSummary && data.rentItemsSummary !== '-' ? '<strong>Rental Items (' + (data.rentDays || 1) + 'd):</strong> ' + data.rentItemsSummary + ' (' + data.rentStartDate + ' to ' + data.rentEndDate + ')<br>' : '') +
            '<strong>Estimated Total:</strong> LKR ' + Number(data.totalLkr || 0).toLocaleString() + '</p>' +
            '<p style="margin-top:18px;color:#4b5563;">DRIO Studio • 898, 5th Mile Post, Panamura, Embilipitiya<br>WhatsApp: 077 581 8552</p>' +
          '</div>'
        );
      }
    }

    ensureIncomeDashboard(ss);

    return ContentService
      .createTextOutput(JSON.stringify({
        ok: true,
        orderId: data.orderId || data.customerId || '',
        emailSent: emailSent,
        recordedAt: now
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        error: err.message
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
