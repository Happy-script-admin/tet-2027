# Hướng dẫn cài đặt Firebase và GitHub Pages — HAPPY LỘC XUÂN

Trang web là **tĩnh** (chạy thẳng trên GitHub Pages, không cần máy chủ, không cần build khi triển khai). Firebase chỉ giữ **dữ liệu động**:
tài khoản/mã đăng nhập, lời chúc (kèm ảnh người dùng gửi), lịch & cấu hình sự kiện, lượt chơi và điểm, nhật ký hoạt động, Lucky riêng từng thành viên tại `/luck/<mid>`.
Mọi hình ảnh của giao diện và minigame nằm ngay trong repo (`assets/img/`), xem `assets/img/README.md`.

Thời gian làm: khoảng 20 phút. Bạn **không** cần biến môi trường hay khóa bí mật nào; toàn bộ cấu hình là 2 giá trị công khai dán vào `js/config.js`.

> **Quan trọng về bảo mật.** `apiKey` của Firebase Web *không phải bí mật*, ai mở trang cũng thấy. An toàn đến từ **Security Rules + Authentication**
> bên dưới. Đừng bao giờ để Rules ở chế độ "test mode" (`.read: true`, `.write: true`). Làm đủ bước 4 và bước 9.

## Checklist các việc phải làm thủ công

| # | Việc | Ở đâu |
|---|---|---|
| 1 | Lấy `apiKey` và `appId` của Web app, dán vào `js/config.js`, commit | Firebase Console + repo |
| 2 | Bật đăng nhập **Email/Password** | Authentication |
| 3 | Thêm tên miền GitHub Pages vào **Authorized domains** | Authentication → Settings |
| 4 | Dán **Rules của Realtime Database** (khối ở mục 4) rồi **Publish** | Realtime Database → Rules |
| 5 | Tạo tài khoản **Admin** và thêm `uid` vào nhánh `/admins` | Authentication + Realtime Database |
| 6 | (Tùy chọn) Bật Storage và dán Rules Storage (mục 6) | Storage |
| 7 | Giới hạn `apiKey` theo tên miền | Google Cloud Console |
| 8 | Bật GitHub Pages (nhánh `main`, thư mục gốc) | GitHub repo → Settings → Pages |
| 9 | Vào `#/admin`, nạp cấu hình mẫu, cấp mã, chạy **Kiểm tra bảo mật** | Trang web |

## 1. Lấy apiKey và appId

Dự án Firebase của bạn: `savepassword-a1933`, Realtime Database tại
`https://savepassword-a1933-default-rtdb.asia-southeast1.firebasedatabase.app`.

1. Firebase Console → chọn dự án → biểu tượng bánh răng → **Project settings** → tab **General**.
2. Cuộn xuống **Your apps**. Chưa có thì bấm biểu tượng `</>` (Web), đặt tên app (ví dụ `loc-xuan-web`), **không** cần bật Firebase Hosting.
3. Ở khung **SDK setup and configuration** chọn *Config*, sao chép `apiKey` và `appId`.
4. Mở `js/config.js`, thay `PASTE_API_KEY_HERE` và `PASTE_APP_ID_HERE`. Các giá trị còn lại (`authDomain`, `databaseURL`, `projectId`) đã điền sẵn;
   `storageBucket` đối chiếu với Console (`...firebasestorage.app` hoặc `...appspot.com`) và sửa nếu khác.
5. Commit và push. Trước khi làm bước này, trang chỉ hiện màn hình "Gần xong rồi".

## 2. Bật Authentication (Email/Password)

Authentication → **Sign-in method** → **Email/Password** → bật mục đầu tiên (không cần bật "Email link"). Lưu lại.

Cách đăng nhập của người chơi: họ nhập **mã cá nhân** dạng `LOC-XXXXX-XXXXX`. Trình duyệt biến mã thành một email + mật khẩu "ảo"
(băm SHA-256, đuôi `@hlx.example.com`, **không gửi thư thật**) rồi đăng nhập Firebase Auth. Không có danh sách mã nào nằm trong mã nguồn trang;
mã gốc chỉ có trong `/adminOnly/codes` mà chỉ Admin đọc được.

> Đừng đổi `OPTIONS.emailDomain` trong `js/config.js` sau khi đã cấp mã, vì mọi mã cũ sẽ mất tác dụng.

## 3. Authorized domains

Authentication → **Settings** → **Authorized domains** → **Add domain**: `<tên-github-của-bạn>.github.io`
(với repo này là `happy-script-admin.github.io`). `localhost` có sẵn nếu bạn muốn chạy thử trên máy.

## 4. Realtime Database: dán Rules (khối đầy đủ)

Realtime Database → tab **Rules** → xóa hết nội dung cũ → dán **toàn bộ** khối dưới đây → **Publish**.
(Cùng nội dung với tệp `firebase/database.rules.json`; tệp này được sinh từ `scripts/build-rules.mjs` và kiểm thử bằng `tests/rules.test.mjs`.)

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "admins": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid"
      }
    },
    "authMap": {
      ".read": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "$authUid": {
        ".read": "auth != null && auth.uid === $authUid",
        ".validate": "newData.isString() && newData.val().matches(/^[a-z0-9]{2,16}$/)"
      }
    },
    "adminOnly": {
      ".read": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)"
    },
    "members": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "$mid": {
        ".validate": "$mid.matches(/^[a-z0-9]{2,16}$/) && newData.hasChildren(['name', 'createdAt'])",
        "name": {
          ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 40"
        },
        "createdAt": {
          ".validate": "newData.isNumber()"
        },
        "lastLoginAt": {
          ".write": "(auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) && data.parent().exists()",
          ".validate": "newData.isNumber() && newData.val() === now"
        },
        "loginCount": {
          ".write": "(auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) && data.parent().exists()",
          ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() === (data.exists() ? data.val() + 1 : 1)"
        },
        "disabled": {
          ".validate": "newData.isBoolean()"
        },
        "note": {
          ".validate": "newData.isString() && newData.val().length >= 0 && newData.val().length <= 200"
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "luck": {
      ".read": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "$mid": {
        ".read": "(auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true)",
        ".validate": "newData.isNumber() && newData.val() >= -100 && newData.val() <= 100 && newData.val() % 1 === 0"
      }
    },
    "config": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "event": {
        "name": {
          ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 80"
        },
        "startAt": {
          ".validate": "newData.isNumber()"
        },
        "endAt": {
          ".validate": "newData.isNumber()"
        },
        "tz": {
          ".validate": "newData.isString() && newData.val().length >= 3 && newData.val().length <= 60"
        },
        "lat": {
          ".validate": "newData.isNumber() && newData.val() >= -90 && newData.val() <= 90"
        },
        "lon": {
          ".validate": "newData.isNumber() && newData.val() >= -180 && newData.val() <= 180"
        },
        "place": {
          ".validate": "newData.isString() && newData.val().length >= 0 && newData.val().length <= 80"
        },
        "budget": {
          ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 1000000000"
        },
        "$other": {
          ".validate": false
        }
      },
      "games": {
        "$gameId": {
          ".validate": "newData.hasChildren(['title', 'openAt', 'closeAt', 'maxAttempts', 'maxScore', 'minMs', 'maxMs', 'enabled']) && $gameId.matches(/^[a-z][a-z0-9_]{1,23}$/)",
          "title": {
            ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 60"
          },
          "desc": {
            ".validate": "newData.isString() && newData.val().length >= 0 && newData.val().length <= 300"
          },
          "order": {
            ".validate": "newData.isNumber()"
          },
          "openAt": {
            ".validate": "newData.isNumber()"
          },
          "closeAt": {
            ".validate": "newData.isNumber()"
          },
          "maxAttempts": {
            ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 5 && newData.val() % 1 === 0"
          },
          "maxScore": {
            ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 5000 && newData.val() % 1 === 0"
          },
          "minMs": {
            ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 3600000 && newData.val() % 1 === 0"
          },
          "maxMs": {
            ".validate": "newData.isNumber() && newData.val() >= 1000 && newData.val() <= 3600000 && newData.val() % 1 === 0"
          },
          "enabled": {
            ".validate": "newData.isBoolean()"
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "prizes": {
        "$i": {
          ".validate": "newData.hasChildren(['from', 'to', 'amount'])",
          "from": {
            ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 100 && newData.val() % 1 === 0"
          },
          "to": {
            ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 100 && newData.val() % 1 === 0"
          },
          "amount": {
            ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 100000000 && newData.val() % 1 === 0"
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "$other": {
        ".validate": false
      }
    },
    "state": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "locked": {
        ".validate": "newData.isBoolean()"
      },
      "lockedAt": {
        ".validate": "newData.isNumber()"
      },
      "message": {
        ".validate": "newData.isString() && newData.val().length >= 0 && newData.val().length <= 300"
      },
      "$other": {
        ".validate": false
      }
    },
    "final": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)"
    },
    "wishes": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "$mid": {
        ".write": "(auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) && root.child('state').child('locked').val() !== true && newData.exists()",
        ".validate": "newData.hasChildren(['text', 'updatedAt', 'name'])",
        "text": {
          ".validate": "newData.isString() && newData.val().length >= 3 && newData.val().length <= 500"
        },
        "name": {
          ".validate": "newData.isString() && newData.val() === root.child('members').child($mid).child('name').val()"
        },
        "updatedAt": {
          ".validate": "newData.isNumber() && ((auth != null && root.child('admins').child(auth.uid).val() === true) || newData.val() === now)"
        },
        "photo": {
          ".validate": "newData.hasChildren(['kind'])",
          "kind": {
            ".validate": "newData.val() === 'storage' || newData.val() === 'inline'"
          },
          "url": {
            ".validate": "newData.isString() && newData.val().length <= 900 && newData.val().beginsWith('https://firebasestorage.googleapis.com/') && newData.val().contains('wishes%2F' + auth.uid + '%2F')"
          },
          "path": {
            ".validate": "newData.isString() && newData.val().length <= 200 && newData.val().beginsWith('wishes/' + auth.uid + '/')"
          },
          "rev": {
            ".validate": "newData.isNumber()"
          },
          "$other": {
            ".validate": false
          }
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "wishPhotos": {
      "$mid": {
        ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
        ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true) || ((auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) && root.child('state').child('locked').val() !== true)",
        ".validate": "newData.isString() && newData.val().length <= 220000 && newData.val().beginsWith('data:image/jpeg;base64,')"
      }
    },
    "moderation": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "hidden": {
        "$mid": {
          ".validate": "newData.isBoolean()"
        }
      }
    },
    "attempts": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "$gameId": {
        "$mid": {
          "$aid": {
            ".write": "!data.exists() && newData.exists() && (auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) && root.child('state').child('locked').val() !== true && root.child('config').child('games').child($gameId).child('enabled').val() === true && now >= root.child('config').child('games').child($gameId).child('openAt').val() && now <= root.child('config').child('games').child($gameId).child('closeAt').val() && ($aid === 'a1' || ($aid === 'a2' && data.parent().child('a1').exists() && root.child('config').child('games').child($gameId).child('maxAttempts').val() >= 2) || ($aid === 'a3' && data.parent().child('a2').exists() && root.child('config').child('games').child($gameId).child('maxAttempts').val() >= 3) || ($aid === 'a4' && data.parent().child('a3').exists() && root.child('config').child('games').child($gameId).child('maxAttempts').val() >= 4) || ($aid === 'a5' && data.parent().child('a4').exists() && root.child('config').child('games').child($gameId).child('maxAttempts').val() >= 5)) && !newData.child('score').exists() && !newData.child('finishedAt').exists() && !newData.child('voided').exists() || data.exists() && newData.exists() && (auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) && root.child('state').child('locked').val() !== true && !data.child('score').exists() && !data.child('voided').exists() && newData.child('score').exists() && now - data.child('startedAt').val() >= root.child('config').child('games').child($gameId).child('minMs').val() && now - data.child('startedAt').val() <= root.child('config').child('games').child($gameId).child('maxMs').val() + 5000",
            ".validate": "$aid.matches(/^a[1-5]$/) && newData.hasChildren(['startedAt'])",
            "startedAt": {
              ".validate": "newData.isNumber() && ((auth != null && root.child('admins').child(auth.uid).val() === true) || (data.exists() ? newData.val() === data.val() : newData.val() === now))"
            },
            "finishedAt": {
              ".validate": "newData.isNumber() && ((auth != null && root.child('admins').child(auth.uid).val() === true) || newData.val() === now)"
            },
            "score": {
              ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 5000 && newData.val() % 1 === 0 && newData.val() <= root.child('config').child('games').child($gameId).child('maxScore').val()"
            },
            "detail": {
              ".validate": "newData.isString() && newData.val().length >= 0 && newData.val().length <= 400"
            },
            "voided": {
              ".validate": "newData.isBoolean() && (auth != null && root.child('admins').child(auth.uid).val() === true)"
            },
            "$other": {
              ".validate": false
            }
          }
        }
      }
    },
    "presence": {
      ".read": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
      "$mid": {
        ".write": "((auth != null && root.child('authMap').child(auth.uid).val() === $mid) && (auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true)) || (auth != null && root.child('admins').child(auth.uid).val() === true)",
        ".validate": "newData.hasChildren(['online', 'lastSeen'])",
        "online": {
          ".validate": "newData.isBoolean()"
        },
        "lastSeen": {
          ".validate": "newData.val() === now"
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "activity": {
      ".read": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      ".write": "(auth != null && root.child('admins').child(auth.uid).val() === true)",
      "$id": {
        ".write": "(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(root.child('authMap').child(auth.uid).val()).child('disabled').val() !== true) && !data.exists() && newData.exists() && newData.child('mid').val() === root.child('authMap').child(auth.uid).val()",
        ".validate": "newData.hasChildren(['mid', 'type', 'at'])",
        "mid": {
          ".validate": "newData.isString()"
        },
        "type": {
          ".validate": "newData.isString() && newData.val().matches(/^(login|logout|wish|game_start|game_finish)$/)"
        },
        "at": {
          ".validate": "newData.val() === now || (auth != null && root.child('admins').child(auth.uid).val() === true)"
        },
        "game": {
          ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 24"
        },
        "score": {
          ".validate": "newData.isNumber()"
        },
        "$other": {
          ".validate": false
        }
      }
    }
  }
}
```

Tóm tắt những gì Rules đảm bảo:

- Chỉ **thành viên có tài khoản Auth được Admin cấp** (có dòng trong `/authMap`) mới đọc được dữ liệu. Người lạ tự đăng ký Auth (apiKey là công khai) vẫn **không đọc/ghi được gì**.
- Thành viên chỉ ghi được: lời chúc của chính mình, `lastLoginAt/loginCount`, `presence` của mình, nhật ký của mình và các **lượt chơi của mình**.
- Lượt chơi: giờ bắt đầu do **máy chủ** ghi (`startedAt = now`), nộp điểm phải sau thời gian tối thiểu và trước thời gian tối đa của trò,
  điểm là số nguyên không vượt mức tối đa, lượt tuần tự `a1, a2, …` không vượt số lượt cho phép, ngoài khung giờ mở trò hoặc khi sự kiện bị khóa là bị từ chối,
  không sửa điểm sau khi đã nộp.
- `/adminOnly` (mã đăng nhập), `/admins`, `/config`, `/state`, `/moderation`, `/final`, `/authMap`, `/members` chỉ Admin ghi.
- Không dùng quyền đọc/ghi mở ở bất kỳ nhánh nào.

## 5. Tạo tài khoản Admin (bắt buộc làm tay trong Console)

Quyền Admin được xác định ở **phía Firebase**, không phải chỉ ẩn nút trên giao diện. Nhánh `/admins` **không ghi được từ trình duyệt**; bạn thêm bằng Console:

1. Authentication → **Users** → **Add user**: nhập email thật của bạn và **mật khẩu mạnh** (khác mọi mật khẩu khác).
2. Sao chép **User UID** của tài khoản vừa tạo.
3. Realtime Database → tab **Data** → trỏ vào gốc → dấu `+` → tên khóa `admins` → thêm con: khóa = **UID đó**, giá trị = `true` (kiểu boolean).
   Kết quả: `/admins/<UID>: true`.
4. Mở `https://<trang-của-bạn>/#/admin` và đăng nhập bằng email/mật khẩu này.

Muốn thêm Admin khác: lặp lại. Muốn thu hồi: xóa dòng UID khỏi `/admins`.

## 6. Firebase Storage (tùy chọn, chỉ cho ảnh đính kèm lời chúc)

Ảnh đính kèm lời chúc có hai chế độ (`OPTIONS.photoStorage` trong `js/config.js`):

- `'auto'` (mặc định): thử Storage trước; nếu chưa bật hoặc lỗi thì **tự chuyển** sang lưu ảnh nén (≤ 150 KB, JPEG) ở nhánh riêng `/wishPhotos/<mã>` của Realtime Database.
- `'inline'`: luôn lưu ảnh nén trong Realtime Database, **không cần Storage**. Phù hợp quy mô 20 bạn bè và là cách rẻ nhất.
- `'storage'`: chỉ dùng Storage.

Nếu muốn dùng Storage: Console → **Storage** → **Get started** (một số dự án mới yêu cầu nâng lên gói Blaze; nếu bạn không muốn, bỏ qua mục này và đặt `'inline'`).
Sau đó tab **Rules** → dán khối sau → **Publish**:

```
rules_version = '2';

// Firebase Storage Rules – HAPPY LỘC XUÂN
//
// GIỚI HẠN CẦN BIẾT: Storage Rules KHÔNG đọc được Realtime Database, nên không thể kiểm tra "uid này có phải
// thành viên không". Vì vậy:
//   • Mỗi tài khoản chỉ ghi/đọc được thư mục mang đúng uid của mình  -> không ai ghi đè/xóa/đọc ảnh của người khác.
//   • Ảnh chỉ HIỂN THỊ cho người khác qua link tải có token bí mật, mà link đó chỉ nằm trong Realtime Database
//     (nhánh /wishes) – nơi đã khóa chặt theo thành viên.
//   • Giới hạn loại tệp + dung lượng; không cho ghi đè (tạo tệp mới mỗi lần).
// Ảnh giao diện/minigame KHÔNG nằm ở Storage: chúng là tệp tĩnh trong repo (assets/img/).

service firebase.storage {
  match /b/{bucket}/o {

    function signedIn() { return request.auth != null; }
    function isImage() { return request.resource.contentType.matches('image/(jpeg|png|webp)'); }

    // Ảnh đính kèm lời chúc: wishes/{uid}/{tên-tệp}
    match /wishes/{uid}/{file} {
      allow read: if signedIn() && request.auth.uid == uid;          // chủ sở hữu cần đọc để lấy link tải
      allow create: if signedIn() && request.auth.uid == uid
                    && isImage() && request.resource.size < 1500 * 1024
                    && file.matches('[a-z0-9]{4,32}[.]jpg');
      allow update, delete: if false;                                // không ghi đè, không xóa từ client
    }

    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

Lưu ý giới hạn của Storage Rules: chúng không đọc được Realtime Database nên không biết "uid này có phải thành viên không". Vì vậy mỗi tài khoản chỉ ghi/đọc thư mục mang **đúng uid của mình**,
chỉ tạo tệp mới (không ghi đè/xóa), ảnh JPG/PNG/WebP dưới 1,5 MB; người khác xem ảnh qua đường dẫn có token bí mật chỉ nằm trong `/wishes` (đã khóa theo thành viên).
Ảnh giao diện/minigame **không** ở Storage.

## 7. Giới hạn apiKey theo tên miền (khuyến nghị)

Google Cloud Console → chọn dự án `savepassword-a1933` → **APIs & Services → Credentials** → khóa **Browser key** (do Firebase tạo) →
**Application restrictions: Websites** → thêm `https://<tên-github-của-bạn>.github.io/*` (và `http://localhost:*` nếu cần chạy thử). Lưu.
Điều này chặn người khác dùng khóa của bạn từ trang web khác. (Muốn mạnh hơn nữa có thể bật **App Check**, không bắt buộc với nhóm bạn bè.)

## 8. Bật GitHub Pages

Repo → **Settings** → **Pages** → *Build and deployment*: **Deploy from a branch** → branch `main`, thư mục `/ (root)` → Save.
Sau 1 đến 2 phút trang chạy tại `https://<tên-github-của-bạn>.github.io/tet-2027/`. Mọi đường dẫn trong mã đều là đường dẫn tương đối nên chạy được dưới tiền tố `/tet-2027/`.
Tệp `.nojekyll` đã có sẵn; `vendor/firebase.js` là bản Firebase SDK đã đóng gói sẵn (xây lại bằng `npm run vendor` nếu bạn nâng phiên bản).

## 9. Lần đầu vào khu vực Admin

1. Mở `…/#/admin`, đăng nhập bằng tài khoản Admin (bước 5).
2. Tab **Lịch & sự kiện**: bấm **Nạp cấu hình mẫu** để tạo sự kiện, 5 trò chơi và bảng thưởng mặc định (tổng 500.000đ). Sau đó chỉnh giờ mở/đóng, số lượt, giải thưởng tùy ý.
3. Tab **Thành viên**: nhập tên (hoặc **Thêm hàng loạt**) → hệ thống tạo tài khoản và hiện **mã cá nhân**. Chuyển sang xem **Thẻ mã** để in hoặc chụp gửi từng bạn.
   Mất mã: bấm **Mã & quản lý** → cấp lại mã mới (mã cũ vô hiệu).
4. Tab **Bảo mật**: bấm **Chạy kiểm tra**. Bộ kiểm tra thực hiện hơn 60 phép thử thật lên Firebase của bạn (khách chưa đăng nhập, người lạ có Auth, thành viên thường, Admin),
   rồi dọn dữ liệu thử. **Tất cả phải "Đạt".** Nếu có "Không đạt", đừng phát mã; kiểm tra lại bạn đã dán đúng và **Publish** Rules ở bước 4.
5. Gửi đường dẫn trang và mã cho từng bạn. Lần đầu đăng nhập, mỗi người sẽ được yêu cầu viết lời chúc.
6. Khi kết thúc: tab **Kết thúc** → **Khóa sự kiện** (chặn mọi lượt chơi mới ở tầng Rules) → xem trước Top 20 → **Chốt bảng xếp hạng** (lưu bản chốt vào `/final`, trang xếp hạng hiển thị bản này).

## Dữ liệu được lưu ở đâu

| Nhánh | Nội dung | Ai ghi |
|---|---|---|
| `/members`, `/authMap`, `/adminOnly/codes` | thành viên, ánh xạ uid → thành viên, mã gốc | Admin |
| `/wishes`, `/wishPhotos` | lời chúc, ảnh nén (khi không dùng Storage) | chủ lời chúc |
| `/config`, `/state`, `/moderation`, `/final` | sự kiện/trò/giải, khóa sự kiện, ẩn lời chúc, bản chốt | Admin |
| `/attempts/<trò>/<thành viên>/<aN>` | lượt chơi, điểm | thành viên (ràng buộc chặt), Admin |
| `/presence`, `/activity` | đang online, nhật ký đăng nhập/chơi | thành viên (chỉ của mình) |

## Giới hạn cần biết (nói thẳng)

- **Điểm minigame tính trên máy người chơi.** Rules chặn rất nhiều kiểu gian lận (giờ bắt đầu của máy chủ, thời gian tối thiểu/tối đa, trần điểm, đúng số lượt, bố cục trò cố định theo lượt),
  nhưng một người rành kỹ thuật vẫn có thể nộp điểm cao hợp lệ về mặt Rules (ví dụ gần mức tối đa). Với nhóm bạn bè, Admin có tab **Theo dõi** (cờ nghi vấn: điểm ≥95% mức tối đa hoặc nộp sát thời gian tối thiểu; nhật ký hoạt động) và có thể **hủy/xóa lượt**.
- Câu đố **Đuổi hình bắt chữ** chỉ lưu giá trị băm của đáp án, nhưng tệp nguồn `data/puzzles.source.json` nằm trong repo công khai. Muốn giữ bí mật đáp án, hãy xóa tệp này khỏi repo sau khi chạy `node scripts/build-puzzles.mjs` (giữ bản trên máy bạn).
- Gói Spark (miễn phí) của Realtime Database giới hạn khoảng 100 kết nối đồng thời: dư sức cho ~20 người.
- Đồng hồ: giờ mở/đóng trò và đếm ngược dùng giờ **máy chủ** (qua `serverTimeOffset`), nên chỉnh giờ điện thoại không có tác dụng.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân thường gặp |
|---|---|
| Trang hiện "Gần xong rồi" | Chưa dán `apiKey`/`appId` vào `js/config.js` hoặc chưa push |
| `auth/operation-not-allowed` | Chưa bật Email/Password (bước 2) |
| `auth/unauthorized-domain`, `auth/requests-from-referer-...-are-blocked` | Thiếu Authorized domain (bước 3) hoặc referrer của apiKey chưa khớp (bước 7) |
| "Mã chưa đúng" dù đúng | Mã bị cấp lại (mã cũ vô hiệu), tài khoản bị tắt, hoặc `emailDomain` đã bị đổi |
| `PERMISSION_DENIED` khi Admin thao tác | Chưa thêm UID vào `/admins` (bước 5) hoặc Rules chưa Publish |
| Ảnh đính kèm không tải lên | Storage chưa bật/Rules chưa dán: đặt `photoStorage: 'inline'` |
| Lượt chơi báo "quá thời gian" | Người chơi để máy ngủ quá lâu giữa chừng; lượt đó không được ghi điểm |
