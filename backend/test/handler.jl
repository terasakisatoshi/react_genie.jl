@testset "Stack response" begin
    response = MyApp.stack()
    @test response.status == 200
    @test startswith(HTTP.header(response, "Content-Type"), "application/json")
    @test json_body(response) == Dict("frontend" => "React", "backend" => "Julia")
end

@testset "Request handler" begin
    @testset "Delegation and API response headers" begin
        for method in ("GET", "HEAD")
            request = HTTP.Request(method, "/api/stack?source=test")
            received = HTTP.Request[]
            response = MyApp.handle_request(request, req -> begin
                push!(received, req)
                HTTP.Response(200, [
                    "Content-Type" => "application/json",
                    "Server" => "upstream",
                    "Access-Control-Allow-Origin" => "https://example.com",
                    "Access-Control-Allow-Credentials" => "true",
                    "X-Content-Type-Options" => "none",
                    "Cache-Control" => "public, max-age=60",
                ]; body = "{\"stack\":true}")
            end)

            @test only(received) === request
            @test response.status == 200
            @test HTTP.header(response, "Content-Type") == "application/json"
            @test json_body(response) == Dict("stack" => true)
            @test HTTP.header(response, "Cache-Control") == "no-store"
            @test HTTP.header(response, "X-Content-Type-Options") == "nosniff"
            @test !HTTP.hasheader(response, "Server")
            @test !HTTP.hasheader(response, "Access-Control-Allow-Origin")
            @test !HTTP.hasheader(response, "Access-Control-Allow-Credentials")
        end
    end

    @testset "Generic public errors" begin
        request = HTTP.Request("GET", "/api/stack")
        for (upstream_status, public_status, message) in (
            (404, 404, "Not found"),
            (500, 500, "Internal server error"),
            (503, 500, "Internal server error"),
        )
            response = MyApp.handle_request(request, _ ->
                HTTP.Response(upstream_status, ["Content-Type" => "text/plain"]; body = "Internal route details"))

            @test response.status == public_status
            @test startswith(HTTP.header(response, "Content-Type"), "application/json")
            @test json_body(response) == Dict("error" => message)
            @test HTTP.header(response, "Cache-Control") == "no-store"
            @test HTTP.header(response, "X-Content-Type-Options") == "nosniff"
        end
    end

    @testset "Unsupported methods bypass routing" begin
        for method in ("POST", "PUT", "PATCH", "DELETE", "OPTIONS")
            request = HTTP.Request(method, "/api/stack")
            response = MyApp.handle_request(request, _ -> error("An unsupported method reached the router"))

            @test response.status == 405
            @test HTTP.header(response, "Allow") == "GET, HEAD"
            @test json_body(response) == Dict("error" => "Method not allowed")
        end
    end
end
