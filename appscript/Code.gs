/*************************************************************************
 * بن شلبي | MIDO Coffee — Google Apps Script Backend
 * يعمل كـ REST API فوق Google Sheets (بدون أي قاعدة بيانات SQL)
 *
 * خطوات التركيب:
 * 1) أنشئ Google Sheet جديد وسمّه "BinShalabi Orders DB".
 * 2) أنشئ ورقتين بالاسم بالضبط: "Orders" و "Products".
 * 3) في صف العناوين لكل ورقة أضف الأعمدة كما هو موضح أدناه.
 * 4) من القائمة: Extensions > Apps Script، الصق هذا الكود في Code.gs.
 * 5) اضغط Deploy > New deployment > اختر "Web app".
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6) انسخ رابط الـ Web App والصقه داخل js/api.js في المتغيّر SCRIPT_URL.
 *
 * أعمدة ورقة Orders:
 * ID | Date | Customer Name | Phone | Address | Delivery Type | Products | Quantity | Total | Notes | Status
 *
 * أعمدة ورقة Products:
 * Product ID | Name | Description | Category | Small Price | Medium Price | Large Price | Image URL | Available
 *************************************************************************/

const SHEET_ORDERS = "Orders";
const SHEET_PRODUCTS = "Products";

function getSheet_(name){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if(!sheet){
    sheet = ss.insertSheet(name);
    if(name === SHEET_ORDERS){
      sheet.appendRow(["ID","Date","Customer Name","Phone","Address","Delivery Type","Products","Quantity","Total","Notes","Status"]);
    }
    if(name === SHEET_PRODUCTS){
      sheet.appendRow(["Product ID","Name","Description","Category","Small Price","Medium Price","Large Price","Image URL","Available"]);
    }
  }
  return sheet;
}

function jsonOut_(obj){
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheetToObjects_(sheet){
  const data = sheet.getDataRange().getValues();
  if(data.length < 2) return [];
  const headers = data[0];
  return data.slice(1).filter(row => row[0] !== "").map(row => {
    const obj = {};
    headers.forEach((h,i) => obj[h] = row[i]);
    return obj;
  });
}

/* ---------------- Products mapping ---------------- */
function productRowToObj_(row){
  return {
    id: row[0], name: row[1], description: row[2], category: row[3],
    small: row[4], medium: row[5], large: row[6], image: row[7],
    available: row[8] === true || row[8] === "TRUE" || row[8] === "true",
  };
}

function getProducts_(){
  const sheet = getSheet_(SHEET_PRODUCTS);
  const rows = sheet.getDataRange().getValues().slice(1).filter(r => r[0] !== "");
  return rows.map(productRowToObj_);
}

function addProduct_(p){
  const sheet = getSheet_(SHEET_PRODUCTS);
  const id = "P" + Utilities.getUuid().slice(0,6).toUpperCase();
  sheet.appendRow([id, p.name, p.description || "", p.category || "", p.small || "", p.medium || "", p.large || "", p.image || "", p.available !== false]);
  return { id, ...p };
}

function updateProduct_(p){
  const sheet = getSheet_(SHEET_PRODUCTS);
  const data = sheet.getDataRange().getValues();
  for(let i=1; i<data.length; i++){
    if(String(data[i][0]) === String(p.id)){
      sheet.getRange(i+1, 1, 1, 9).setValues([[
        p.id, p.name, p.description || "", p.category || "",
        p.small || "", p.medium || "", p.large || "", p.image || "", p.available !== false
      ]]);
      return true;
    }
  }
  return false;
}

function deleteProduct_(id){
  const sheet = getSheet_(SHEET_PRODUCTS);
  const data = sheet.getDataRange().getValues();
  for(let i=1; i<data.length; i++){
    if(String(data[i][0]) === String(id)){
      sheet.deleteRow(i+1);
      return true;
    }
  }
  return false;
}

/* ---------------- Orders mapping ---------------- */
function orderRowToObj_(row){
  return {
    id: row[0], date: row[1], customerName: row[2], phone: row[3], address: row[4],
    deliveryType: row[5], products: row[6], quantity: row[7], total: row[8], notes: row[9], status: row[10],
  };
}

function getOrders_() {

  const sheet = getSheet_(SHEET_ORDERS);

  const rows = sheet
    .getDataRange()
    .getValues()
    .slice(1)
    .filter(r => r[0] != "");

  return rows
    .map(orderRowToObj_)
    .reverse();

}
function addOrder_(o){
  const sheet = getSheet_(SHEET_ORDERS);
  const id = "ORD" + Utilities.getUuid().slice(0,6).toUpperCase();
  const date = new Date().toISOString();
  sheet.appendRow([id, date, o.customerName, o.phone, o.address || "", o.deliveryType, o.products, o.quantity, o.total, o.notes || "", "Pending"]);
  return { id, date, status:"Pending", ...o };
}

function updateOrderStatus_(id, status){
  const sheet = getSheet_(SHEET_ORDERS);
  const data = sheet.getDataRange().getValues();
  for(let i=1; i<data.length; i++){
    if(String(data[i][0]) === String(id)){
      sheet.getRange(i+1, 11).setValue(status);
      return true;
    }
  }
  return false;
}

/* ---------------- HTTP Entry points ---------------- */
function doGet(e){
  const action = e.parameter.action;
  try{
    if(action === "getProducts") return jsonOut_({ success:true, data:getProducts_() });
    if(action === "getOrders") return jsonOut_({ success:true, data:getOrders_() });
    return jsonOut_({ success:false, error:"Unknown action" });
  }catch(err){
    return jsonOut_({ success:false, error: err.message });
  }
}

function doPost(e){
  try{
    const body = JSON.parse(e.postData.contents);
    const action = body.action;

    if(action === "addOrder"){
      return jsonOut_({ success:true, data: addOrder_(body) });
    }
    if(action === "addProduct"){
      return jsonOut_({ success:true, data: addProduct_(body) });
    }
    if(action === "updateProduct"){
      const ok = updateProduct_(body);
      return jsonOut_({ success: ok, error: ok ? null : "Product not found" });
    }
    if(action === "deleteProduct"){
      const ok = deleteProduct_(body.id);
      return jsonOut_({ success: ok, error: ok ? null : "Product not found" });
    }
    if(action === "updateOrderStatus"){
      const ok = updateOrderStatus_(body.id, body.status);
      return jsonOut_({ success: ok, error: ok ? null : "Order not found" });
    }
    return jsonOut_({ success:false, error:"Unknown action" });
  }catch(err){
    return jsonOut_({ success:false, error: err.message });
  }
}
