// OpenAPI 3 spec served at /api/docs (Swagger UI) and /api/docs.json.
module.exports = {
  "openapi": "3.0.3",
  "info": {
    "title": "SkillSwap API",
    "version": "4.0.0",
    "description": "Peer skill-exchange platform API: intelligent matching, skill credits, mentorship sessions, project collaboration, proof of skills, campus communities, verified organisations posting real-world challenges for student teams (applications, terms-gated workspaces, submissions, verified completions), reports/admin moderation and outcome metrics. Register accepts role student|organisation (admin cannot self-register) plus an organisation profile object. Real-time chat/notifications/presence use Socket.IO with JWT handshake auth (events: message:send, message:new, message:read, notification:new, presence:list, presence:update, typing)."
  },
  "servers": [
    {
      "url": "http://localhost:5000",
      "description": "Local dev"
    }
  ],
  "components": {
    "securitySchemes": {
      "bearerAuth": {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT"
      }
    },
    "schemas": {
      "OrganisationProfile": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string"
          },
          "type": {
            "type": "string"
          },
          "description": {
            "type": "string"
          },
          "website": {
            "type": "string"
          },
          "city": {
            "type": "string"
          },
          "area": {
            "type": "string"
          },
          "contactEmail": {
            "type": "string"
          },
          "logoUrl": {
            "type": "string"
          },
          "registrationNumber": {
            "type": "string"
          },
          "proofLink": {
            "type": "string"
          },
          "verificationStatus": {
            "type": "string"
          },
          "reviewNotes": {
            "type": "string"
          },
          "verifiedAt": {
            "type": "string"
          }
        }
      },
      "Compensation": {
        "type": "object",
        "properties": {
          "type": {
            "type": "string"
          },
          "amount": {
            "type": "number"
          },
          "credits": {
            "type": "number"
          },
          "note": {
            "type": "string"
          }
        }
      },
      "ChallengeInput": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string"
          },
          "problemDescription": {
            "type": "string"
          },
          "requiredSkills": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "category": {
            "type": "string"
          },
          "deadline": {
            "type": "string",
            "format": "date-time"
          },
          "deliverables": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "teamSize": {
            "type": "integer"
          },
          "location": {
            "type": "object",
            "properties": {
              "city": {
                "type": "string"
              },
              "area": {
                "type": "string"
              },
              "mode": {
                "type": "string"
              }
            }
          },
          "eligibility": {
            "type": "string",
            "enum": [
              "pilot-college",
              "all"
            ]
          },
          "pilotCollege": {
            "type": "string"
          },
          "compensation": {
            "$ref": "#/components/schemas/Compensation"
          },
          "certificateOffered": {
            "type": "boolean"
          },
          "certificateIssuer": {
            "type": "string"
          },
          "termsText": {
            "type": "string"
          },
          "status": {
            "type": "string",
            "enum": [
              "draft",
              "open",
              "closed",
              "in-progress",
              "completed",
              "cancelled"
            ]
          }
        }
      },
      "ChallengeApplication": {
        "type": "object",
        "properties": {
          "challenge": {
            "type": "string"
          },
          "student": {
            "type": "string"
          },
          "coverNote": {
            "type": "string"
          },
          "skillsExplanation": {
            "type": "string"
          },
          "availability": {
            "type": "string"
          },
          "status": {
            "type": "string"
          },
          "orgMessage": {
            "type": "string"
          },
          "rejectionReason": {
            "type": "string"
          },
          "termsAcceptedAt": {
            "type": "string"
          }
        }
      },
      "ChallengeSubmission": {
        "type": "object",
        "properties": {
          "challenge": {
            "type": "string"
          },
          "submittedBy": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "link": {
            "type": "string"
          },
          "fileUrl": {
            "type": "string"
          },
          "note": {
            "type": "string"
          },
          "status": {
            "type": "string"
          },
          "feedback": {
            "type": "string"
          }
        }
      },
      "VerifiedCompletion": {
        "type": "object",
        "properties": {
          "challenge": {
            "type": "string"
          },
          "organisation": {
            "type": "string"
          },
          "student": {
            "type": "string"
          },
          "role": {
            "type": "string"
          },
          "rating": {
            "type": "number"
          },
          "feedback": {
            "type": "string"
          },
          "completedAt": {
            "type": "string"
          }
        }
      },
      "ReportInput": {
        "type": "object",
        "properties": {
          "targetType": {
            "type": "string",
            "enum": [
              "organisation",
              "challenge"
            ]
          },
          "targetId": {
            "type": "string"
          },
          "reason": {
            "type": "string",
            "enum": [
              "fake-certificate",
              "suspicious",
              "payment-issue",
              "misleading",
              "other"
            ]
          },
          "details": {
            "type": "string"
          }
        }
      }
    }
  },
  "paths": {
    "/api/health": {
      "get": {
        "summary": "Health check",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        }
      }
    },
    "/api/auth/register": {
      "post": {
        "summary": "Register (sends verification email; login allowed before verifying)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "name": {
                    "type": "string"
                  },
                  "email": {
                    "type": "string"
                  },
                  "password": {
                    "type": "string"
                  },
                  "college": {
                    "type": "string"
                  },
                  "skillsOffered": {
                    "type": "array"
                  },
                  "skillsWanted": {
                    "type": "array"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/auth/login": {
      "post": {
        "summary": "Login, returns JWT",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "email": {
                    "type": "string"
                  },
                  "password": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/auth/me": {
      "get": {
        "summary": "Current user profile incl. profileCompletion",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/auth/verify-email": {
      "post": {
        "summary": "Verify email with token from email link",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "token": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/auth/resend-verification": {
      "post": {
        "summary": "Resend verification email",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/auth/forgot-password": {
      "post": {
        "summary": "Request password reset (generic response, no user enumeration)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "email": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/auth/reset-password": {
      "post": {
        "summary": "Reset password with token",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "token": {
                    "type": "string"
                  },
                  "password": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/users": {
      "get": {
        "summary": "Browse students: search, category, match % (incl. isPerfectSwap + reciprocalSkills), pagination; ?perfectSwap=true filters to Perfect Swaps, ?sort=perfectSwap lists them first",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "parameters": [
          {
            "name": "search",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "Name/college/skill"
          },
          {
            "name": "category",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "Skill category"
          },
          {
            "name": "sort",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "match|perfectSwap (Perfect Swaps first, then match %)|newest|rating"
          },
          {
            "name": "page",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "Page number"
          },
          {
            "name": "limit",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "1-50"
          },
          {
            "name": "minMatch",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "0-100"
          },
          {
            "name": "perfectSwap",
            "in": "query",
            "schema": {
              "type": "string",
              "enum": [
                "true",
                "false"
              ]
            },
            "description": "true = only Perfect Swaps (you teach them a wanted skill and they teach you one)"
          }
        ]
      }
    },
    "/api/users/recommendations": {
      "get": {
        "summary": "Recommended partners: Perfect Swaps first, then match percentage (cards include isPerfectSwap + reciprocalSkills)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "parameters": [
          {
            "name": "limit",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "Max results"
          }
        ]
      }
    },
      "/api/users/me/outcomes": {
        "get": {
          "summary": "My learning outcomes (student only; org/admin 403): {summary:{sessionsCompleted,hoursTaught,hoursLearned,exchangesCompleted,projectsJoined,projectsCompleted,portfolioItems,endorsementsReceived,verifiedRecords,creditsEarned,creditsSpent,creditsBalance,exchangeBalanceHours}, skillsLearning:[{skill,sessions,hours,goalsTotal,goalsDone}], skillsTeaching:[{skill,learners,hours,averageRating|null}], timeline:[{type:session_completed|exchange_completed|project_completed|endorsement|verified_challenge,title,description,date}] newest first, max 30}",
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "responses": {
            "200": {
              "description": "Success"
            },
            "400": {
              "description": "Validation / insufficient credits"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          }
        }
      },
    "/api/users/me": {
      "put": {
        "summary": "Update own profile, experience, social links, skills",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "name": {
                    "type": "string"
                  },
                  "college": {
                    "type": "string"
                  },
                  "bio": {
                    "type": "string"
                  },
                  "experience": {
                    "type": "string"
                  },
                  "socialLinks": {
                    "type": "object"
                  },
                  "skillsOffered": {
                    "type": "array"
                  },
                  "skillsWanted": {
                    "type": "array"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/users/me/avatar": {
      "post": {
        "summary": "Upload avatar (multipart field 'avatar', PNG/JPG/WebP, max 2MB)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "type": "object",
                "properties": {
                  "avatar": {
                    "type": "string",
                    "format": "binary"
                  }
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Remove profile picture",
        "responses": {
          "200": {
            "description": "Success"
          },
          "401": {
            "description": "Unauthorised"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/users/{id}": {
      "get": {
        "summary": "One student profile with match % and rating",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/requests": {
      "post": {
        "summary": "Create exchange request",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "to": {
                    "type": "string"
                  },
                  "offeredSkill": {
                    "type": "string"
                  },
                  "wantedSkill": {
                    "type": "string"
                  },
                  "message": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      },
      "get": {
        "summary": "List requests",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "parameters": [
          {
            "name": "box",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "sent|received"
          },
          {
            "name": "status",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "pending|accepted|rejected|cancelled|completed"
          }
        ]
      }
    },
    "/api/requests/{id}": {
      "patch": {
        "summary": "Accept/reject/cancel (pending) or complete (accepted)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "status": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/chat/partners": {
      "get": {
        "summary": "Chat-eligible partners (accepted/completed exchanges) with online status",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/chat/conversations": {
      "get": {
        "summary": "Conversation list with unread counts",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/chat/conversations/{id}/messages": {
      "get": {
        "summary": "Message history (marks read)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/chat/conversations/{id}/read": {
      "patch": {
        "summary": "Mark conversation read",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/chat/with/{userId}": {
      "get": {
        "summary": "Messages with a partner (403 until exchange accepted)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/chat/messages": {
      "post": {
        "summary": "Send a message (REST fallback; real-time via Socket.IO message:send)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "recipientId": {
                    "type": "string"
                  },
                  "text": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/notifications": {
      "get": {
        "summary": "Notification history with unread count",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "parameters": [
          {
            "name": "page",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "Page"
          },
          {
            "name": "limit",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "Page size"
          },
          {
            "name": "unreadOnly",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "true"
          }
        ]
      }
    },
    "/api/notifications/read-all": {
      "patch": {
        "summary": "Mark all notifications read",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/notifications/{id}/read": {
      "patch": {
        "summary": "Mark one notification read",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/reviews": {
      "post": {
        "summary": "Rate/review a completed exchange (once per party)",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "exchangeRequestId": {
                    "type": "string"
                  },
                  "rating": {
                    "type": "number"
                  },
                  "comment": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/reviews/user/{id}": {
      "get": {
        "summary": "Reviews, average rating and verified completed count for a student",
        "responses": {
          "200": {
            "description": "Success"
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "security": [
          {
            "bearerAuth": []
          }
        ]
      }
    },
    "/api/stats": {
      "get": {
        "summary": "Public outcome metrics (students, exchanges, sessions, hours, projects, portfolio, communities, credits circulated)",
        "security": [],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        }
      }
    },
    "/api/credits/me": {
      "get": {
        "summary": "Wallet: balance, earned/spent/granted totals, paginated ledger (counterparty name + explanatory note per entry), rules {creditsPerHour:1,welcomeGrant:2,autoConfirmHours,dailyEarnCap,weeklyEarnCap,pairDailyCap,noCashValue:true} and fairness {hoursTaught,hoursLearned,creditsEarned,creditsSpent}; runs the session auto-confirm sweep first",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        }
      }
    },
    "/api/mentorships": {
      "post": {
        "summary": "Request mentorship from a student who teaches the skill",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "mentor": {
                    "type": "string"
                  },
                  "skill": {
                    "type": "string"
                  },
                  "message": {
                    "type": "string"
                  },
                  "goals": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      },
      "get": {
        "summary": "List my mentorships (?role=mentor|mentee&status=) with session progress",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        }
      }
    },
    "/api/mentorships/{id}": {
      "patch": {
        "summary": "Mentor accepts/declines; either party completes/cancels",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "status": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/mentorships/{id}/goals": {
      "put": {
        "summary": "Update mentorship learning goals / progress checklist",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "goals": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/sessions": {
      "post": {
        "summary": "Propose a learning session in an active mentorship (cost = durationHours credits, released on learner-confirmed completion)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "mentorship": {
                    "type": "string"
                  },
                  "topic": {
                    "type": "string"
                  },
                  "scheduledAt": {
                    "type": "string"
                  },
                  "durationHours": {
                    "type": "string"
                  },
                  "mode": {
                    "type": "string"
                  },
                  "location": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      },
      "get": {
        "summary": "List my sessions (?when=upcoming|past&status=proposed|confirmed|declined|cancelled|completed|no-show|awaiting_confirmation|disputed); runs the auto-confirm sweep (SESSION_AUTO_CONFIRM_HOURS, default 72) first",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        }
      }
    },
    "/api/sessions/{id}": {
      "patch": {
        "summary": "Confirm/decline/cancel/no-show a session, or complete it: teacher completing -> awaiting_confirmation (no credits move, learner notified); learner completing -> completed + credits transfer learner -> teacher. No-show/cancel never move credits.",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "status": {
                    "type": "string",
                    "enum": [
                      "confirmed",
                      "declined",
                      "cancelled",
                      "completed",
                      "no-show"
                    ],
                    "description": "Resulting session status may be awaiting_confirmation (teacher completed) or completed (learner completed)"
                  },
                  "progressNotes": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
      "/api/sessions/{id}/confirm": {
        "post": {
          "summary": "Learner confirms a teacher-marked session (from awaiting_confirmation): completed + credits transfer exactly once; insufficient balance 400 / earn cap 429 leaves it awaiting_confirmation",
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "responses": {
            "200": {
              "description": "Success"
            },
            "400": {
              "description": "Validation / insufficient credits"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            },
            "429": {
              "description": "Earn cap reached; credits stay pending"
            }
          },
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/sessions/{id}/dispute": {
        "post": {
          "summary": "Learner disputes a teacher-marked session (from awaiting_confirmation, reason required): status disputed, credits frozen, admins notified, Report (targetType session) opened",
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "responses": {
            "200": {
              "description": "Success"
            },
            "400": {
              "description": "Validation / insufficient credits"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "reason": {
                      "type": "string",
                      "description": "Why the session should not be paid (required)"
                    }
                  }
                }
              }
            }
          }
        }
      },
    "/api/projects": {
      "post": {
        "summary": "Create a collaboration project",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "description": {
                    "type": "string"
                  },
                  "category": {
                    "type": "string"
                  },
                  "skillsNeeded": {
                    "type": "string"
                  },
                  "rolesNeeded": {
                    "type": "string"
                  },
                  "maxTeamSize": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      },
      "get": {
        "summary": "Browse/search/filter projects (?search=&category=&status=&mine=1&page=&limit=)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        }
      }
    },
    "/api/projects/{id}": {
      "get": {
        "summary": "Project detail with team, applications and tasks",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ]
      },
      "patch": {
        "summary": "Owner edits project details/status (complete notifies team)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "description": {
                    "type": "string"
                  },
                  "status": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/projects/{id}/apply": {
      "post": {
        "summary": "Apply to join a project team",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "role": {
                    "type": "string"
                  },
                  "message": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/projects/{id}/applications/{applicationId}": {
      "patch": {
        "summary": "Owner accepts/rejects an application",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "applicationId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "status": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/projects/{id}/tasks": {
      "post": {
        "summary": "Create a task (members only, assignee must be a member)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "description": {
                    "type": "string"
                  },
                  "assignee": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/projects/{id}/tasks/{taskId}": {
      "patch": {
        "summary": "Update task status/assignee (owner, creator or assignee)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "taskId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "status": {
                    "type": "string"
                  },
                  "assignee": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/portfolio": {
      "post": {
        "summary": "Add proof-of-skills portfolio item (multipart; optional image, project/exchange link)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "description": {
                    "type": "string"
                  },
                  "skills": {
                    "type": "string"
                  },
                  "link": {
                    "type": "string"
                  },
                  "project": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/portfolio/user/{id}": {
      "get": {
        "summary": "A student's portfolio with verified endorsements",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ]
      }
    },
    "/api/portfolio/{id}": {
      "delete": {
        "summary": "Delete own portfolio item",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ]
      }
    },
    "/api/portfolio/{id}/endorse": {
      "post": {
        "summary": "Endorse as a verified collaborator (completed exchange or project teammate)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "feedback": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/communities": {
      "post": {
        "summary": "Create a campus community/club",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "name": {
                    "type": "string"
                  },
                  "institution": {
                    "type": "string"
                  },
                  "description": {
                    "type": "string"
                  },
                  "type": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      },
      "get": {
        "summary": "Browse/search communities (?search=&type=&mine=1)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        }
      }
    },
    "/api/communities/{id}": {
      "get": {
        "summary": "Community detail with members and events",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ]
      },
      "patch": {
        "summary": "Admin edits community (verification flag is admin-granted in DB, not via API)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "name": {
                    "type": "string"
                  },
                  "description": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/communities/{id}/join": {
      "post": {
        "summary": "Join a community",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ]
      }
    },
    "/api/communities/{id}/leave": {
      "post": {
        "summary": "Leave a community (owner cannot leave)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ]
      }
    },
    "/api/communities/{id}/events": {
      "post": {
        "summary": "Admin creates an event; members are notified (capped fan-out)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "startsAt": {
                    "type": "string"
                  },
                  "mode": {
                    "type": "string"
                  },
                  "location": {
                    "type": "string"
                  },
                  "capacity": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/communities/{id}/events/{eventId}/rsvp": {
      "post": {
        "summary": "RSVP attending / not attending (members only)",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "Success"
          },
          "201": {
            "description": "Created"
          },
          "400": {
            "description": "Validation / insufficient credits"
          },
          "401": {
            "description": "Unauthorised"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Not found"
          },
          "409": {
            "description": "Conflict"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "eventId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "attending": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    },
      "/api/organisations": {
        "get": {
          "summary": "List organisations (public; suspended/rejected hidden)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "parameters": [
            {
              "name": "type",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "city",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "search",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "verifiedOnly",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "page",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "limit",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/organisations/me": {
        "get": {
          "summary": "Own organisation profile (organisation)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        },
        "put": {
          "summary": "Update organisation profile; identity-field changes reset verification to pending",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrganisationProfile"
                }
              }
            }
          }
        }
      },
      "/api/organisations/me/logo": {
        "post": {
          "summary": "Upload organisation logo (multipart field 'logo', PNG/JPG/WebP <=2MB)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        }
      },
      "/api/organisations/me/dashboard": {
        "get": {
          "summary": "Organisation dashboard counts + verificationStatus",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        }
      },
      "/api/organisations/{id}": {
        "get": {
          "summary": "Public organisation profile (sanitised)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges": {
        "post": {
          "summary": "Create challenge draft/open (organisation; publishing requires verified org)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ChallengeInput"
                }
              }
            }
          }
        },
        "get": {
          "summary": "List published challenges (public)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "parameters": [
            {
              "name": "search",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "skill",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "category",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "compensationType",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "mode",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "city",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "eligibility",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "page",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "limit",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/mine": {
        "get": {
          "summary": "Own challenges, all statuses (organisation)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "status",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/verified-completions/mine": {
        "get": {
          "summary": "My verified completions (student)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        }
      },
      "/api/challenges/{id}": {
        "get": {
          "summary": "Challenge detail (public if published; owner/admin see drafts)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        },
        "put": {
          "summary": "Update challenge (owner organisation; completed cannot be edited)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ChallengeInput"
                }
              }
            }
          }
        }
      },
      "/api/challenges/{id}/publish": {
        "post": {
          "summary": "Publish challenge (verified organisations only)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/{id}/close": {
        "post": {
          "summary": "Close challenge (owner organisation)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/{id}/apply": {
        "post": {
          "summary": "Apply to a challenge (student)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "coverNote": {
                      "type": "string"
                    },
                    "skillsExplanation": {
                      "type": "string"
                    },
                    "availability": {
                      "type": "string"
                    },
                    "portfolioItems": {
                      "type": "array"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/challenges/{id}/applications": {
        "get": {
          "summary": "Applications for a challenge (owner organisation/admin)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "status",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/{id}/accept-terms": {
        "post": {
          "summary": "Accept challenge terms (accepted student; unlocks workspace)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/{id}/workspace": {
        "get": {
          "summary": "Challenge workspace: team, tasks, submissions, announcements, progressPercent (org/active members)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/{id}/tasks": {
        "post": {
          "summary": "Create workspace task (org or active member)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "title": {
                      "type": "string"
                    },
                    "description": {
                      "type": "string"
                    },
                    "assignee": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/challenges/{id}/tasks/{taskId}": {
        "patch": {
          "summary": "Update workspace task status/assignee",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "taskId",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "title": {
                      "type": "string"
                    },
                    "description": {
                      "type": "string"
                    },
                    "status": {
                      "type": "string"
                    },
                    "assignee": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/challenges/{id}/announcements": {
        "post": {
          "summary": "Post announcement (owner organisation)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "title": {
                      "type": "string"
                    },
                    "body": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/challenges/{id}/submissions": {
        "post": {
          "summary": "Submit deliverable link/fileUrl (active member)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "title": {
                      "type": "string"
                    },
                    "link": {
                      "type": "string"
                    },
                    "fileUrl": {
                      "type": "string"
                    },
                    "note": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        },
        "get": {
          "summary": "List submissions (workspace participants)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/challenges/{id}/complete": {
        "post": {
          "summary": "Complete challenge with rating+feedback for every active member; pays credit-based compensation from org balance",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "reviews": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "student": {
                            "type": "string"
                          },
                          "rating": {
                            "type": "number"
                          },
                          "feedback": {
                            "type": "string"
                          },
                          "role": {
                            "type": "string"
                          },
                          "skills": {
                            "type": "array"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/applications/mine": {
        "get": {
          "summary": "My challenge applications (student)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        }
      },
      "/api/applications/{id}/status": {
        "patch": {
          "summary": "Shortlist/accept/reject application (owner organisation; reject requires rejectionReason)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "status": {
                      "type": "string"
                    },
                    "orgMessage": {
                      "type": "string"
                    },
                    "rejectionReason": {
                      "type": "string"
                    },
                    "role": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/applications/{id}/withdraw": {
        "post": {
          "summary": "Withdraw application (student)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/submissions/{id}/review": {
        "patch": {
          "summary": "Review submission: approved/changes-requested (feedback required for changes)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "status": {
                      "type": "string"
                    },
                    "feedback": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/reports": {
        "post": {
          "summary": "Report an organisation or challenge (student)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ReportInput"
                }
              }
            }
          }
        }
      },
      "/api/reports/mine": {
        "get": {
          "summary": "My reports with status (student)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        }
      },
      "/api/verified-completions/mine": {
        "get": {
          "summary": "My verified completions (student)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        }
      },
      "/api/verified-completions/student/{studentId}": {
        "get": {
          "summary": "Verified completions for a student (public)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "parameters": [
            {
              "name": "studentId",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/admin/organisations": {
        "get": {
          "summary": "List organisations incl. verification internals (admin)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "status",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/admin/organisations/{id}/verify": {
        "patch": {
          "summary": "Verify/reject/suspend organisation (admin; suspend closes open challenges)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "decision": {
                      "type": "string"
                    },
                    "reviewNotes": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/admin/challenges": {
        "get": {
          "summary": "List all challenges (admin)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "status",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            },
            {
              "name": "search",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/admin/challenges/{id}/moderate": {
        "patch": {
          "summary": "Moderate challenge: flag/remove/restore/close (admin)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "action": {
                      "type": "string"
                    },
                    "reason": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/api/admin/reports": {
        "get": {
          "summary": "List reports (admin)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "status",
              "in": "query",
              "required": false,
              "schema": {
                "type": "string"
              }
            }
          ]
        }
      },
      "/api/admin/reports/{id}": {
        "patch": {
          "summary": "Resolve/dismiss report (admin)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ],
          "parameters": [
            {
              "name": "id",
              "in": "path",
              "required": true,
              "schema": {
                "type": "string"
              }
            }
          ],
          "requestBody": {
            "required": true,
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "status": {
                      "type": "string"
                    },
                    "adminNotes": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        }
      },
        "/api/admin/sessions": {
          "get": {
            "summary": "Admin session moderation queue (status=disputed by default)",
            "security": [{ "bearerAuth": [] }],
            "parameters": [{ "name": "status", "in": "query", "schema": { "type": "string", "enum": ["proposed","confirmed","awaiting_confirmation","disputed","declined","cancelled","completed","no-show"] } }],
            "responses": { "200": { "description": "Success" }, "401": { "description": "Unauthorised" }, "403": { "description": "Forbidden" } }
          }
        },
        "/api/admin/sessions/{id}/resolve": {
          "post": {
            "summary": "Admin resolves a disputed session: outcome release = completed + credits transfer to teacher; cancel = cancelled, no credits. Both parties notified, dispute report resolved.",
            "security": [
              {
                "bearerAuth": []
              }
            ],
            "responses": {
              "200": {
                "description": "Success"
              },
              "400": {
                "description": "Validation / insufficient credits"
              },
              "401": {
                "description": "Unauthorised"
              },
              "403": {
                "description": "Forbidden"
              },
              "404": {
                "description": "Not found"
              },
              "409": {
                "description": "Conflict"
              },
              "429": {
                "description": "Earn cap reached; session stays disputed"
              }
            },
            "parameters": [
              {
                "name": "id",
                "in": "path",
                "required": true,
                "schema": {
                  "type": "string"
                }
              }
            ],
            "requestBody": {
              "required": true,
              "content": {
                "application/json": {
                  "schema": {
                    "type": "object",
                    "properties": {
                      "outcome": {
                        "type": "string",
                        "enum": [
                          "release",
                          "cancel"
                        ]
                      }
                    }
                  }
                }
              }
            }
          }
        },
      "/api/admin/metrics": {
        "get": {
          "summary": "Extended platform metrics (admin)",
          "responses": {
            "200": {
              "description": "Success"
            },
            "201": {
              "description": "Created"
            },
            "400": {
              "description": "Validation error"
            },
            "401": {
              "description": "Unauthorised"
            },
            "403": {
              "description": "Forbidden"
            },
            "404": {
              "description": "Not found"
            },
            "409": {
              "description": "Conflict"
            }
          },
          "security": [
            {
              "bearerAuth": []
            }
          ]
        }
      }
  }
};
