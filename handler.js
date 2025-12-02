'use strict';

const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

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

const ORGANIZATIONS_TABLE = process.env.ORGANIZATIONS_TABLE;
const USERS_TABLE = process.env.USERS_TABLE;

/**
 * Helper function to create HTTP response
 */
const createResponse = (statusCode, body) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Credentials': true,
  },
  body: JSON.stringify(body),
});

/**
 * Check if organization with given name already exists
 */
const organizationNameExists = async (name, excludeOrgId = null) => {
  const params = {
    TableName: ORGANIZATIONS_TABLE,
    IndexName: 'NameIndex',
    KeyConditionExpression: '#name = :name',
    ExpressionAttributeNames: { '#name': 'name' },
    ExpressionAttributeValues: { ':name': name },
  };

  const result = await dynamoDb.query(params).promise();

  if (excludeOrgId) {
    return result.Items.some(item => item.orgId !== excludeOrgId);
  }

  return result.Count > 0;
};

/**
 * Check if user with given email already exists
 */
const userEmailExists = async (email, excludeUserId = null) => {
  const params = {
    TableName: USERS_TABLE,
    IndexName: 'EmailIndex',
    KeyConditionExpression: 'email = :email',
    ExpressionAttributeValues: { ':email': email },
  };

  const result = await dynamoDb.query(params).promise();

  if (excludeUserId) {
    return result.Items.some(item => item.userId !== excludeUserId);
  }

  return result.Count > 0;
};

/**
 * Check if organization exists by orgId
 */
const getOrganization = async (orgId) => {
  const params = {
    TableName: ORGANIZATIONS_TABLE,
    Key: { orgId },
  };

  const result = await dynamoDb.get(params).promise();
  return result.Item;
};

/**
 * Check if user exists in organization
 */
const getUser = async (orgId, userId) => {
  const params = {
    TableName: USERS_TABLE,
    Key: { orgId, userId },
  };

  const result = await dynamoDb.get(params).promise();
  return result.Item;
};

/**
 * POST /organizations - Create new organization
 */
module.exports.createOrganization = async (event) => {
  try {
    const data = JSON.parse(event.body);

    if (!data.name || !data.description) {
      return createResponse(400, {
        error: 'Validation Error',
        message: 'Name and description are required fields',
      });
    }

    const nameExists = await organizationNameExists(data.name);
    if (nameExists) {
      return createResponse(409, {
        error: 'Conflict',
        message: `Organization with name "${data.name}" already exists`,
      });
    }

    const orgId = uuidv4();
    const timestamp = new Date().toISOString();

    const organization = {
      orgId,
      name: data.name,
      description: data.description,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const params = {
      TableName: ORGANIZATIONS_TABLE,
      Item: organization,
    };

    await dynamoDb.put(params).promise();

    return createResponse(201, {
      message: 'Organization created successfully',
      organization,
    });
  } catch (error) {
    console.error('Error creating organization:', error);
    return createResponse(500, {
      error: 'Internal Server Error',
      message: error.message,
    });
  }
};

/**
 * PUT /organizations - Update organization
 */
module.exports.updateOrganization = async (event) => {
  try {
    const data = JSON.parse(event.body);

    if (!data.orgId) {
      return createResponse(400, {
        error: 'Validation Error',
        message: 'orgId is required',
      });
    }

    const existingOrg = await getOrganization(data.orgId);
    if (!existingOrg) {
      return createResponse(404, {
        error: 'Not Found',
        message: `Organization with id "${data.orgId}" not found`,
      });
    }

    if (data.name && data.name !== existingOrg.name) {
      const nameExists = await organizationNameExists(data.name, data.orgId);
      if (nameExists) {
        return createResponse(409, {
          error: 'Conflict',
          message: `Organization with name "${data.name}" already exists`,
        });
      }
    }

    const timestamp = new Date().toISOString();

    const params = {
      TableName: ORGANIZATIONS_TABLE,
      Key: { orgId: data.orgId },
      UpdateExpression: 'SET #name = :name, description = :description, updatedAt = :updatedAt',
      ExpressionAttributeNames: { '#name': 'name' },
      ExpressionAttributeValues: {
        ':name': data.name || existingOrg.name,
        ':description': data.description || existingOrg.description,
        ':updatedAt': timestamp,
      },
      ReturnValues: 'ALL_NEW',
    };

    const result = await dynamoDb.update(params).promise();

    return createResponse(200, {
      message: 'Organization updated successfully',
      organization: result.Attributes,
    });
  } catch (error) {
    console.error('Error updating organization:', error);
    return createResponse(500, {
      error: 'Internal Server Error',
      message: error.message,
    });
  }
};

/**
 * POST /organizations/{orgId}/users - Create user in organization
 */
module.exports.createUser = async (event) => {
  try {
    const orgId = event.pathParameters.orgId;
    const data = JSON.parse(event.body);

    if (!data.name || !data.email) {
      return createResponse(400, {
        error: 'Validation Error',
        message: 'Name and email are required fields',
      });
    }

    const organization = await getOrganization(orgId);
    if (!organization) {
      return createResponse(404, {
        error: 'Not Found',
        message: `Organization with id "${orgId}" not found`,
      });
    }

    const emailExists = await userEmailExists(data.email);
    if (emailExists) {
      return createResponse(409, {
        error: 'Conflict',
        message: `User with email "${data.email}" already exists`,
      });
    }

    const userId = uuidv4();
    const timestamp = new Date().toISOString();

    const user = {
      orgId,
      userId,
      name: data.name,
      email: data.email,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const params = {
      TableName: USERS_TABLE,
      Item: user,
    };

    await dynamoDb.put(params).promise();

    return createResponse(201, {
      message: 'User created successfully',
      user,
    });
  } catch (error) {
    console.error('Error creating user:', error);
    return createResponse(500, {
      error: 'Internal Server Error',
      message: error.message,
    });
  }
};

/**
 * PUT /organizations/{orgId}/users - Update user in organization
 */
module.exports.updateUser = async (event) => {
  try {
    const orgId = event.pathParameters.orgId;
    const data = JSON.parse(event.body);

    if (!data.userId) {
      return createResponse(400, {
        error: 'Validation Error',
        message: 'userId is required',
      });
    }

    const organization = await getOrganization(orgId);
    if (!organization) {
      return createResponse(404, {
        error: 'Not Found',
        message: `Organization with id "${orgId}" not found`,
      });
    }

    const existingUser = await getUser(orgId, data.userId);
    if (!existingUser) {
      return createResponse(404, {
        error: 'Not Found',
        message: `User with id "${data.userId}" not found in organization "${orgId}"`,
      });
    }

    if (data.email && data.email !== existingUser.email) {
      const emailExists = await userEmailExists(data.email, data.userId);
      if (emailExists) {
        return createResponse(409, {
          error: 'Conflict',
          message: `User with email "${data.email}" already exists`,
        });
      }
    }

    const timestamp = new Date().toISOString();

    const params = {
      TableName: USERS_TABLE,
      Key: { orgId, userId: data.userId },
      UpdateExpression: 'SET #name = :name, email = :email, updatedAt = :updatedAt',
      ExpressionAttributeNames: { '#name': 'name' },
      ExpressionAttributeValues: {
        ':name': data.name || existingUser.name,
        ':email': data.email || existingUser.email,
        ':updatedAt': timestamp,
      },
      ReturnValues: 'ALL_NEW',
    };

    const result = await dynamoDb.update(params).promise();

    return createResponse(200, {
      message: 'User updated successfully',
      user: result.Attributes,
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return createResponse(500, {
      error: 'Internal Server Error',
      message: error.message,
    });
  }
};
