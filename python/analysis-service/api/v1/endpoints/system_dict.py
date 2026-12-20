# -*- coding: utf-8 -*-
"""
@file: system_dict.py
@description: 系统数据字典接口：国家字典读取与同步。
    读取端点对外独立暴露为 /api/v1/system/countries（与 intelligence / live-calendar 解耦）。
@author: Lensgcx (GaoCangxiong)
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from api.v1.schemas.system_dict import (
    SysDictCountriesResponse,
    SysDictCountriesSyncResponse,
)
from analysis_service.application.system.system_dict_service import SystemDictService
from analysis_service.bootstrap.system_dict import build_system_dict_service

router = APIRouter(tags=["SystemDict"])


@router.get(
    "/countries",
    response_model=SysDictCountriesResponse,
    summary="List system country dictionary",
)
def list_system_countries(
    service: SystemDictService = Depends(build_system_dict_service),
) -> SysDictCountriesResponse:
    """读取国家字典（DB-first，落库后不再回源）。"""
    return SysDictCountriesResponse(**service.list_countries())


@router.post(
    "/countries/sync",
    response_model=SysDictCountriesSyncResponse,
    summary="Sync country dictionary from upstream",
)
def sync_system_countries(
    service: SystemDictService = Depends(build_system_dict_service),
) -> SysDictCountriesSyncResponse:
    """从上游对账刷新国家字典（幂等 upsert + 软禁用下线国家）。"""
    return SysDictCountriesSyncResponse(**service.sync_countries())
