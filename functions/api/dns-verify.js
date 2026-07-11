"use strict";

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

async function queryDns(name, type) {
  const res = await fetch(
    "https://dns.google/resolve?name=" + encodeURIComponent(name) + "&type=" + type,
    { headers: { Accept: "application/dns-json" } }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return (data.Answer || []).map(function (row) {
    return String(row.data || "").replace(/\.$/, "");
  });
}

function hasTxtMatch(values, token) {
  if (!token) return false;
  const needle = String(token).toLowerCase();
  return values.some(function (v) {
    return String(v).toLowerCase().includes(needle);
  });
}

function hasCnameMatch(values, target) {
  if (!target) return false;
  const needle = String(target).toLowerCase().replace(/\.$/, "");
  return values.some(function (v) {
    return String(v).toLowerCase().replace(/\.$/, "") === needle;
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const hostname = String(body.hostname || "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    const token = body.token || "";
    const cnameTarget = String(body.cnameTarget || "shops.amiqplace.com")
      .toLowerCase()
      .replace(/\.$/, "");

    if (!hostname) {
      return json({ ok: false, error: "Brak hostname" }, 400);
    }

    const txtName = "_amiqplace-verification." + hostname;
    const txtValues = await queryDns(txtName, "TXT");
    const txtOk = hasTxtMatch(txtValues, token);

    const wwwCname = await queryDns("www." + hostname, "CNAME");
    const cnameOk = hasCnameMatch(wwwCname, cnameTarget);

    const apexCname = await queryDns(hostname, "CNAME");
    const apexCnameOk = hasCnameMatch(apexCname, cnameTarget);

    const aRecords = await queryDns(hostname, "A");
    const aOk = aRecords.length > 0;

    const ok = txtOk && (cnameOk || apexCnameOk || aOk);

    return json({
      ok: ok,
      txtOk: txtOk,
      cnameOk: cnameOk || apexCnameOk,
      aOk: aOk,
      hints: ok
        ? "Rekordy DNS wyglądają poprawnie."
        : [
            !txtOk ? "Brak rekordu TXT _amiqplace-verification." + hostname : null,
            !(cnameOk || apexCnameOk || aOk)
              ? "Brak CNAME www → " + cnameTarget + " (lub rekordu A na apex)."
              : null
          ]
            .filter(Boolean)
            .join(" ")
    });
  } catch (err) {
    return json({ ok: false, error: err && err.message ? err.message : "Błąd weryfikacji DNS" }, 500);
  }
}
