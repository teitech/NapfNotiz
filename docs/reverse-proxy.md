# Reverse Proxy

NapfNotiz spricht im Container nur HTTP (Port 3000). HTTPS übernimmt dein Reverse Proxy.

## Das Wichtigste

1. **HTTPS ist Pflicht** für Kamera, Passkeys und Offline-Modus. Auch im Heimnetz und über VPN.
2. **`BASE_URL`** muss genau der Adresse im Browser entsprechen. Passkeys hängen an der Domain: **Nach einem Domainwechsel sind alle Passkeys ungültig.** Passwort und TOTP funktionieren weiter.
3. **Den Port nicht ins Internet öffnen.** Nur der Proxy darf ihn erreichen, sonst lässt sich die Besucheradresse fälschen und die Begrenzung der Anmeldeversuche umgehen.
4. **Host weitergeben:** Der Proxy muss `Host` oder `X-Forwarded-Host` mit der öffentlichen Adresse senden, sonst scheitert das Speichern.
5. **Upload-Größe:** 12 MB für Fotos, bis `MAX_IMPORT_MB` (Standard 200 MB) für den Import.
6. NapfNotiz sendet HSTS für die eigene Adresse (ein Jahr, ohne Subdomains).

## Besucheradresse

Die Begrenzung der Anmeldeversuche nutzt `X-Forwarded-For`. Enthält der Header genau eine Adresse (Caddy im Standard), ist nichts zu tun. Hängt dein Proxy an eine Kette an oder stehen mehrere Proxys hintereinander, trage deren Adressen in `TRUSTED_PROXIES` ein. Ohne erkennbare Adresse teilen sich alle Besucher ein Limit.

## Caddy

```caddy
napfnotiz.example.de {
	reverse_proxy 127.0.0.1:3000
}
```

## nginx

```nginx
server {
    listen 443 ssl;
    server_name napfnotiz.example.de;
    # ssl_certificate …; ssl_certificate_key …;
    client_max_body_size 200m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Nginx Proxy Manager

Ziel `http`, Port 3000, „Force SSL“ an. Unter „Advanced“ `client_max_body_size 200m;` eintragen. Er hängt Adressen an den Header an, setze deshalb `TRUSTED_PROXIES` auf seine Adresse, falls davor noch ein Proxy steht.

## Proxy auf einem anderen Rechner

In `docker-compose.yml` den Port auf `"3000:3000"` ändern und mit einer Firewall-Regel nur den Proxy zulassen. Achtung: Docker umgeht `ufw`-Regeln, nutze die Proxmox-Firewall oder die Kette `DOCKER-USER`. Eine feste Host-Adresse im Port kann nach einem Neustart scheitern, wenn Docker startet, bevor die Adresse da ist.
