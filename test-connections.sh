#!/bin/bash

# Test script for Connections API
# You'll need to replace the tokens with actual JWT tokens from your browser

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

API_BASE="http://localhost:3000/api"

echo -e "${BLUE}=== Connections API Test Script ===${NC}"
echo "Make sure your backend is running on port 3000"
echo

# You'll need to get these tokens from your browser's dev tools
# Go to Application > Local Storage or check Network tab for Authorization headers
echo -e "${BLUE}Step 1: Get your auth tokens${NC}"
echo "1. Open browser dev tools"
echo "2. Go to Application > Local Storage > Supabase tokens"
echo "3. Or check Network tab for Authorization: Bearer <token>"
echo
read -p "Enter User A's JWT token: " USER_A_TOKEN
read -p "Enter User B's email (to send request to): " USER_B_EMAIL

echo
echo -e "${BLUE}Step 2: Send connection request (User A -> User B)${NC}"
curl -X POST "$API_BASE/connections" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_A_TOKEN" \
  -d "{\"target_user_id_or_email\": \"$USER_B_EMAIL\"}" \
  -w "\nHTTP Status: %{http_code}\n" | jq '.'

echo
echo -e "${BLUE}Step 3: Check User A's connections${NC}"
curl -X GET "$API_BASE/connections" \
  -H "Authorization: Bearer $USER_A_TOKEN" \
  -w "\nHTTP Status: %{http_code}\n" | jq '.'

echo
echo -e "${GREEN}Now login as User B and check their connections to see the pending request${NC}"
echo -e "${GREEN}User B should see this request in their 'Requests' tab${NC}" 