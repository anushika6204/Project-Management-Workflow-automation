# Test evidence

## Python

Command:

```powershell
python -m pytest analytics -q
```

Result:

```text
4 passed in 0.96s
```

## Node

API tests are present in `api/tests/server.test.js`. Node.js was unavailable in the local environment during verification.

```powershell
cd api
npm install
npm test
```

## Frontend

```powershell
cd frontend
npm install
npm test
npm run build
```
