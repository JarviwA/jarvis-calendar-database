// Google Apps Script (Paste di Extensions > Apps Script pada Spreadsheet Anda)
// Kode ini menghubungkan Spreadsheet Anda agar merespons GET (ambil data) dan POST (tambah/edit/hapus data)

function doGet(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var rows = sheet.getDataRange().getValues();
  var headers = rows[0];
  var data = [];
  
  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j].toLowerCase()] = row[j];
    }
    data.push(obj);
  }
  
  return ContentService.createTextOutput(JSON.stringify({ status: "success", data: data }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  
  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var rows = sheet.getDataRange().getValues();
    var headers = rows[0];
    
    // Jika header kosong, buat header baru
    if (headers[0] === "") {
      headers = ["id", "title", "date", "time", "category", "desc"];
      sheet.appendRow(headers);
    }
    
    var action = data.action;
    
    if (action === "add") {
      sheet.appendRow([data.id, data.title, data.date, data.time, data.category, data.desc]);
    } else if (action === "update") {
      for (var i = 1; i < rows.length; i++) {
        if (rows[i][0] == data.id) {
          sheet.getRange(i + 1, 1, 1, 6).setValues([[data.id, data.title, data.date, data.time, data.category, data.desc]]);
          break;
        }
      }
    } else if (action === "delete") {
      for (var i = 1; i < rows.length; i++) {
        if (rows[i][0] == data.id) {
          sheet.deleteRow(i + 1);
          break;
        }
      }
    }
    
    return ContentService.createTextOutput(JSON.stringify({ status: "success" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (f) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: f.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
