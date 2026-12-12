@echo off
julia --startup-file=no --project="%~dp0.." "%~dp0..\bootstrap.jl"
