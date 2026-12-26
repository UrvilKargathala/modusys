import assert from "node:assert/strict";
import { shortAddress } from "./customer-address";

assert.equal(shortAddress({ address: "Milestone-Pristine,", city: "Surat" }), "Milestone-Pristine, Surat");
assert.equal(shortAddress({ address: "Pavan Palace, Adajan Gam, Surat", city: "surat" }), "Pavan Palace, Adajan Gam, Surat");
assert.equal(shortAddress({ address: "C-1502, Casa Rivera,Pal Road ,  Adajan ", city: "Surat" }), "C-1502, Casa Rivera, Pal Road, Adajan, Surat");
assert.equal(shortAddress({ address: "45, City Light", city: "395007" }), "45, City Light");
assert.equal(shortAddress({ address: "", city: "Navsari" }), "Navsari");
assert.equal(shortAddress({ address: " , ", city: null }), "");

console.log("customer-address: ok");
