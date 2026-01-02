/// <reference path="./types/index.d.ts" />

interface IAppOption {
  globalData: {
    isLogin: boolean
    userInfo: import('../miniprogram/types/index').UserInfo | null
    token: string
  }
  wxLogin(): Promise<boolean>
  logout(): void
  checkLogin(): boolean
  clearLoginState(): void
}