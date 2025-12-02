#!/bin/bash

BASE_URL="https://l4gqz4oqfc.execute-api.eu-north-1.amazonaws.com/dev"

echo "=============================================="
echo "   TESTING AWS SERVERLESS API ENDPOINTS"
echo "=============================================="
echo ""

# Test 1: Create Organization
echo "1. POST /organizations - Create Organization"
echo "----------------------------------------------"
ORG_RESPONSE=$(curl -s -X POST "$BASE_URL/organizations" \
  -H "Content-Type: application/json" \
  -d '{"name": "AWS Tech Corp", "description": "A technology company on AWS"}')
echo "$ORG_RESPONSE" | jq .
ORG_ID=$(echo "$ORG_RESPONSE" | jq -r '.organization.orgId')
echo ""

# Test 2: Try to create organization with same name (should fail with 409)
echo "2. POST /organizations - Create Duplicate Organization (expect 409)"
echo "----------------------------------------------"
curl -s -X POST "$BASE_URL/organizations" \
  -H "Content-Type: application/json" \
  -d '{"name": "AWS Tech Corp", "description": "Another company"}' | jq .
echo ""

# Test 3: Update Organization
echo "3. PUT /organizations - Update Organization"
echo "----------------------------------------------"
curl -s -X PUT "$BASE_URL/organizations" \
  -H "Content-Type: application/json" \
  -d "{\"orgId\": \"$ORG_ID\", \"name\": \"AWS Tech Corp Updated\", \"description\": \"Updated description on AWS\"}" | jq .
echo ""

# Test 4: Create User in Organization
echo "4. POST /organizations/{orgId}/users - Create User"
echo "----------------------------------------------"
USER_RESPONSE=$(curl -s -X POST "$BASE_URL/organizations/$ORG_ID/users" \
  -H "Content-Type: application/json" \
  -d '{"name": "John AWS", "email": "john@awstechcorp.com"}')
echo "$USER_RESPONSE" | jq .
USER_ID=$(echo "$USER_RESPONSE" | jq -r '.user.userId')
echo ""

# Test 5: Try to create user with same email (should fail with 409)
echo "5. POST /organizations/{orgId}/users - Create User with Duplicate Email (expect 409)"
echo "----------------------------------------------"
curl -s -X POST "$BASE_URL/organizations/$ORG_ID/users" \
  -H "Content-Type: application/json" \
  -d '{"name": "Jane AWS", "email": "john@awstechcorp.com"}' | jq .
echo ""

# Test 6: Update User
echo "6. PUT /organizations/{orgId}/users - Update User"
echo "----------------------------------------------"
curl -s -X PUT "$BASE_URL/organizations/$ORG_ID/users" \
  -H "Content-Type: application/json" \
  -d "{\"userId\": \"$USER_ID\", \"name\": \"John AWS Smith\", \"email\": \"john.smith@awstechcorp.com\"}" | jq .
echo ""

# Test 7: Try to update user in non-existent organization (should fail with 404)
echo "7. PUT /organizations/{orgId}/users - Update User in Non-existent Org (expect 404)"
echo "----------------------------------------------"
curl -s -X PUT "$BASE_URL/organizations/non-existent-org/users" \
  -H "Content-Type: application/json" \
  -d "{\"userId\": \"$USER_ID\", \"name\": \"Test\", \"email\": \"test@test.com\"}" | jq .
echo ""

# Test 8: Validation error - missing required fields
echo "8. POST /organizations - Validation Error (expect 400)"
echo "----------------------------------------------"
curl -s -X POST "$BASE_URL/organizations" \
  -H "Content-Type: application/json" \
  -d '{"name": "Only Name"}' | jq .
echo ""

echo "=============================================="
echo "   ALL AWS TESTS COMPLETED"
echo "=============================================="
