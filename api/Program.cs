using API.Common;
using API.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowSpecificOrigin",
        policy =>
        {
            policy.WithOrigins("http://localhost:4200")
        .AllowAnyHeader()
        .AllowAnyMethod();
        });
});
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowSpecificOrigin",
        policy =>
        {
            policy.AllowAnyOrigin()
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        });
});
var connectionStrings = new ConnectionStrings();
builder.Services.AddControllers().AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    } 
);
builder.Services.AddScoped<API.Common.DatabaseResolver>();
builder.Services.AddHttpClient();
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseMySql(connectionStrings.DefaultConnection,
        connectionStrings.MySqlVersion));


builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = "HNM",
            ValidAudience = "Audience@HNM",
            RoleClaimType = "ROLE",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("sdfsdfdsf34fsdfs@1234fsdfsdfsdg54sdg45dsfgsg5")),
            ClockSkew = TimeSpan.Zero
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = ctx => AccountSessionValidator.ValidateAsync(ctx, connectionStrings.DefaultConnection)
        };
    });
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("ThemMoiDkh", policy =>
        policy.RequireAssertion(ctx =>
        {
            var hasAdmin = ctx.User.IsInRole("ADMIN");

            var hasAdd = ctx.User.IsInRole("ADD_DIEMKEHOACH");
            var hasEdit = ctx.User.IsInRole("EDIT_TANGCUONG");

            return hasAdmin || (hasAdd && hasEdit);
        })
    );
    options.AddPolicy("CapnhatDkh", policy =>
        policy.RequireAssertion(ctx =>
        {
            var hasAdmin = ctx.User.IsInRole("ADMIN");

            var hasEditDkh = ctx.User.IsInRole("EDIT_DIEMKEHOACH");
            var hasEditTc = ctx.User.IsInRole("EDIT_TANGCUONG");

            return hasAdmin || (hasEditDkh && hasEditTc);
        })
    );
    options.AddPolicy("XoaDkh", policy =>
        policy.RequireAssertion(ctx =>
        {
            var hasAdmin = ctx.User.IsInRole("ADMIN");

            var hasDelDkh = ctx.User.IsInRole("DELETE_DIEMKEHOACH");
            var hasDelTc = ctx.User.IsInRole("DELETE_TANGCUONG");

            return hasAdmin || (hasDelDkh && hasDelTc);
        })
    );
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "API",
        Version = "v1",
        Contact = new OpenApiContact
        {
            Name = "",
            Email = "hieu.hh320@gmail.com",
        },
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme.\nExample: 'Bearer {token}'",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            new string[]{}
        }
    });

    var xmlFile = $"{System.Reflection.Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    c.IncludeXmlComments(xmlPath);
});


var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "API V1");
        c.RoutePrefix = "swagger";
    });
}

app.UseStaticFiles();
app.UseHttpsRedirection();
app.UseCors("AllowSpecificOrigin");
app.UseAuthentication();
app.UseAuthorization();
app.UseMiddleware<RequestSizeLimitMiddleware>(100 * 1024 * 1024); // 100 MB
app.UseMiddleware<QueryParamSizeLimitMiddleware>(1024); // 1 KB
app.MapControllers();

 app.Run();
//app.Run("http://0.0.0.0:5000");
