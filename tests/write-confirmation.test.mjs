import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const app=await readFile(new URL("../sites/buyer/app.js",import.meta.url),"utf8");
test("purchase intent is only persisted in the explicit confirm handler",()=>{
 const confirm=app.indexOf('$("confirmWrite").addEventListener("click"');
 const persist=app.indexOf('localStorage.setItem(key,JSON.stringify(list))');
 const cancel=app.indexOf('$("cancelWrite").addEventListener("click"');
 assert.ok(confirm>=0 && persist>confirm && cancel>=0);
 assert.match(app,/LOCAL_SIMULATION_ONLY/);
 assert.match(app,/No supplier, payment, inventory reservation or order system contacted/);
});
