# Serverless Lab: AWS Lambda + API Gateway + DynamoDB

Лабораторна робота з використання Serverless Framework для розгортання AWS Lambda функцій із інтеграцією через API Gateway та DynamoDB.

## Зміст

- [Передумови](#передумови)
- [Встановлення проекту](#встановлення-проекту)
- [Налаштування DynamoDB Local](#налаштування-dynamodb-local)
- [Локальне тестування](#локальне-тестування)
- [Деплой в AWS](#деплой-в-aws)
- [Тестування в AWS](#тестування-в-aws)
- [API Endpoints](#api-endpoints)
- [Відомі проблеми та рішення](#відомі-проблеми-та-рішення)

## Передумови

1. **Node.js** (версія >= 18)
   ```bash
   node --version
   ```

2. **Java** (потрібна для DynamoDB Local)
   ```bash
   java -version
   ```

3. **AWS CLI** (для деплою в AWS)
   ```bash
   aws --version
   ```

4. **Serverless Framework v3** (важливо: версія 3, не 4!)
   ```bash
   npm install -g serverless@3
   serverless --version
   ```

   > **Примітка:** Serverless Framework v4 вимагає платну підписку. Використовуйте v3 для безкоштовної роботи.

## Встановлення проекту

1. **Створіть папку проекту та ініціалізуйте npm:**
   ```bash
   mkdir serverless-lab
   cd serverless-lab
   npm init -y
   ```

2. **Встановіть залежності:**
   ```bash
   npm install aws-sdk uuid@8 serverless-offline serverless-dynamodb
   ```

   > **Важливо:** Використовуйте `uuid@8`, а не останню версію. Версії 9+ є ESM модулями і не працюють з CommonJS (`require()`).

   > **Важливо:** Використовуйте `serverless-dynamodb`, а не `serverless-dynamodb-local`. Старий плагін застарів і має проблеми з автентифікацією.

3. **Структура проекту:**
   ```
   serverless-lab/
   ├── handler.js          # Lambda функції
   ├── serverless.yml      # Конфігурація Serverless
   ├── package.json
   ├── test-api.sh         # Скрипт для локального тестування
   ├── test-aws-api.sh     # Скрипт для тестування в AWS
   └── .dynamodb/          # DynamoDB Local (створюється автоматично)
   ```

## Налаштування DynamoDB Local

### Конфігурація serverless.yml

```yaml
plugins:
  - serverless-dynamodb    # ВАЖЛИВО: саме цей плагін, не serverless-dynamodb-local
  - serverless-offline

custom:
  serverless-dynamodb:     # ВАЖЛИВО: ключ "serverless-dynamodb", не "dynamodb"
    stages:
      - dev
    start:
      port: 8000
      inMemory: true
      migrate: true        # Автоматично створює таблиці
```

### Конфігурація handler.js для роботи з локальною та AWS DynamoDB

```javascript
const AWS = require('aws-sdk');

const isOffline = process.env.IS_OFFLINE === 'true';

const dynamoDbOptions = isOffline
  ? {
      region: 'localhost',
      endpoint: 'http://localhost:8000',
      accessKeyId: 'fakeAccessKeyId',
      secretAccessKey: 'fakeSecretAccessKey'
    }
  : {};

const dynamoDb = new AWS.DynamoDB.DocumentClient(dynamoDbOptions);
```

> **Примітка:** `serverless-offline` автоматично встановлює змінну `IS_OFFLINE=true`.

## Локальне тестування

1. **Запустіть локальний сервер:**
   ```bash
   serverless offline start
   ```

   Ви побачите:
   ```
   DynamoDB - created table serverless-lab-organizations-dev
   DynamoDB - created table serverless-lab-users-dev
   Server ready: http://localhost:3000 🚀
   ```

2. **Тестування endpoints:**
   ```bash
   # Створення організації
   curl -X POST http://localhost:3000/dev/organizations \
     -H "Content-Type: application/json" \
     -d '{"name": "Tech Corp", "description": "A technology company"}'

   # Створення користувача
   curl -X POST http://localhost:3000/dev/organizations/{orgId}/users \
     -H "Content-Type: application/json" \
     -d '{"name": "John Doe", "email": "john@techcorp.com"}'
   ```

3. **Або запустіть тестовий скрипт:**
   ```bash
   chmod +x test-api.sh
   ./test-api.sh
   ```

## Деплой в AWS

### 1. Налаштування AWS CLI

**Спосіб 1: Через aws login (рекомендовано)**
```bash
aws login
```

**Спосіб 2: Через aws configure**
```bash
aws configure
# AWS Access Key ID: ваш_access_key
# AWS Secret Access Key: ваш_secret_key
# Default region name: eu-north-1
# Default output format: json
```

### 2. Перевірка credentials
```bash
aws sts get-caller-identity
```

### 3. Деплой

Якщо використовуєте `aws login`, потрібно експортувати credentials:

```bash
eval "$(aws configure export-credentials --format env)" && serverless deploy
```

Якщо використовуєте `aws configure`:
```bash
serverless deploy
```

Успішний деплой виглядає так:
```
Deploying serverless-lab to stage dev (eu-north-1)

✔ Service deployed to stack serverless-lab-dev (109s)

endpoints:
  POST - https://xxxxxx.execute-api.eu-north-1.amazonaws.com/dev/organizations
  PUT - https://xxxxxx.execute-api.eu-north-1.amazonaws.com/dev/organizations
  POST - https://xxxxxx.execute-api.eu-north-1.amazonaws.com/dev/organizations/{orgId}/users
  PUT - https://xxxxxx.execute-api.eu-north-1.amazonaws.com/dev/organizations/{orgId}/users
```

### 4. Видалення ресурсів з AWS
```bash
serverless remove
```

## Тестування в AWS

1. **Оновіть URL в `test-aws-api.sh`** з вашим API Gateway endpoint

2. **Запустіть тести:**
   ```bash
   chmod +x test-aws-api.sh
   ./test-aws-api.sh
   ```

## API Endpoints

| Метод | Endpoint | Опис |
|-------|----------|------|
| POST | /organizations | Створення організації |
| PUT | /organizations | Оновлення організації |
| POST | /organizations/{orgId}/users | Створення користувача |
| PUT | /organizations/{orgId}/users | Оновлення користувача |

### Приклади запитів

**Створення організації:**
```json
POST /organizations
{
  "name": "Tech Corp",
  "description": "A technology company"
}
```

**Оновлення організації:**
```json
PUT /organizations
{
  "orgId": "uuid-of-organization",
  "name": "New Name",
  "description": "New description"
}
```

**Створення користувача:**
```json
POST /organizations/{orgId}/users
{
  "name": "John Doe",
  "email": "john@example.com"
}
```

**Оновлення користувача:**
```json
PUT /organizations/{orgId}/users
{
  "userId": "uuid-of-user",
  "name": "John Smith",
  "email": "john.smith@example.com"
}
```

### HTTP статус коди

| Код | Опис |
|-----|------|
| 200 | OK - успішне оновлення |
| 201 | Created - успішне створення |
| 400 | Bad Request - помилка валідації |
| 404 | Not Found - ресурс не знайдено |
| 409 | Conflict - дублікат (назва організації або email) |
| 500 | Internal Server Error |

## Відомі проблеми та рішення

### 1. Serverless Framework v4 вимагає логін
**Проблема:** `Error: You must sign in or use a license key with Serverless Framework V.4`

**Рішення:** Встановіть v3:
```bash
npm install -g serverless@3
```

### 2. Помилка з uuid модулем
**Проблема:** `Error [ERR_REQUIRE_ESM]: require() of ES Module uuid not supported`

**Рішення:** Встановіть uuid версії 8:
```bash
npm uninstall uuid
npm install uuid@8
```

### 3. Старий плагін serverless-dynamodb-local
**Проблема:** `UnrecognizedClientException: The Access Key ID or security token is invalid`

**Рішення:** Використовуйте новий плагін:
```bash
npm uninstall serverless-dynamodb-local
npm install serverless-dynamodb
```

І оновіть `serverless.yml`:
```yaml
plugins:
  - serverless-dynamodb      # замість serverless-dynamodb-local
  - serverless-offline

custom:
  serverless-dynamodb:       # замість dynamodb
    stages:
      - dev
    start:
      port: 8000
      inMemory: true
      migrate: true
```

### 4. AWS credentials не знайдені при деплої
**Проблема:** `AWS provider credentials not found`

**Рішення:** Експортуйте credentials перед деплоєм:
```bash
eval "$(aws configure export-credentials --format env)" && serverless deploy
```

### 5. Lambda timeout при з'єднанні з DynamoDB
**Проблема:** Функція зависає при локальному тестуванні

**Рішення:** Переконайтесь, що `handler.js` правильно налаштовує DynamoDB client з fake credentials для локального режиму:
```javascript
const dynamoDbOptions = isOffline
  ? {
      region: 'localhost',
      endpoint: 'http://localhost:8000',
      accessKeyId: 'fakeAccessKeyId',
      secretAccessKey: 'fakeSecretAccessKey'
    }
  : {};
```

## Корисні команди

```bash
# Запуск локально
serverless offline start

# Деплой в AWS
eval "$(aws configure export-credentials --format env)" && serverless deploy

# Перегляд логів функції
serverless logs -f createOrganization

# Видалення з AWS
serverless remove

# Інформація про сервіс
serverless info
```
